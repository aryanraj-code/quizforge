import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanWhitespace,
  extractTextFromBuffer,
  parseStudyInput,
  UNREADABLE_DOCUMENT_ERROR,
} from '../src/services/parserService.js';
import {
  clampQuestionCount,
  generateValidatedQuiz,
  gradeQuizAttempt,
  normalizeFillBlankText,
  sanitizeQuizForClient,
  shuffleQuestionOptions,
  validateAndProcessQuiz,
} from '../src/services/geminiService.js';

describe('parserService', () => {
  it('cleans excessive whitespace and null bytes', () => {
    const raw = 'Hello   world\r\n\r\n\r\n\r\nNext   line\u0000';
    assert.equal(cleanWhitespace(raw), 'Hello world\n\nNext line');
  });

  it('rejects documents under 100 characters with scanned-PDF 400 error', async () => {
    await assert.rejects(
      () =>
        extractTextFromBuffer({
          originalname: 'scanned.txt',
          buffer: Buffer.from('Too short text'),
        }),
      (err) => err.statusCode === 400 && err.message === UNREADABLE_DOCUMENT_ERROR
    );
  });

  it('extracts valid text from .md buffer and truncates at 25,000 chars', async () => {
    const longText = 'A'.repeat(26000);
    const extracted = await extractTextFromBuffer({
      originalname: 'notes.md',
      buffer: Buffer.from(longText),
    });
    assert.equal(extracted.length, 25000);
  });

  it('validates topic and notes inputs cleanly', async () => {
    const topicResult = await parseStudyInput({
      sourceType: 'topic',
      content: '  Quantum Computing  ',
    });
    assert.equal(topicResult.sourceType, 'topic');
    assert.equal(topicResult.content, 'Quantum Computing');

    await assert.rejects(
      () => parseStudyInput({ sourceType: 'notes', content: 'short note' }),
      (err) => err.statusCode === 400
    );
  });
});

describe('geminiService guardrails, mixed formats, sanitization, and confidence grading', () => {
  it('shuffles options with Fisher-Yates while preserving correctIndex tracking', () => {
    const original = {
      type: 'mcq',
      question: 'What is the powerhouse of the cell?',
      options: ['Mitochondria', 'Ribosome', 'Nucleus', 'Golgi apparatus'],
      correctIndex: 0,
      explanation: 'Mitochondria synthesize ATP.',
    };

    const shuffled = shuffleQuestionOptions(original, () => 0.5);
    assert.equal(shuffled.options.length, 4);
    assert.equal(shuffled.options[shuffled.correctIndex], 'Mitochondria');
    assert.deepEqual([...shuffled.options].sort(), [...original.options].sort());
  });

  it('validates mixed format quizzes (mcq, true_false, fill_blank) and rejects malformed items', () => {
    const rawMixedQuiz = {
      title: 'Mixed Biology Quiz',
      tags: ['Biology', 'Cells'],
      questions: [
        {
          type: 'mcq',
          question: 'Which organelle performs photosynthesis?',
          options: ['Chloroplast', 'Mitochondria', 'Nucleus', 'Ribosome'],
          correctIndex: 0,
          acceptedAnswers: [],
          explanation: 'Chloroplasts contain chlorophyll for photosynthesis.',
        },
        {
          type: 'true_false',
          question: 'Glycolysis takes place in the cytoplasm.',
          options: ['Yes', 'No'], // Should be forced to ['True', 'False']
          correctIndex: 0,
          acceptedAnswers: [],
          explanation: 'Glycolysis occurs in the cytosol.',
        },
        {
          type: 'fill_blank',
          question: 'The main energy currency of the cell is ___.',
          options: ['ignored'], // Should be forced to []
          correctIndex: 2, // Should be forced to null
          acceptedAnswers: ['ATP', 'adenosine triphosphate'],
          explanation: 'ATP stores transferable chemical energy.',
        },
        {
          // Invalid fill_blank with empty acceptedAnswers -> rejected
          type: 'fill_blank',
          question: 'Invalid blank ___',
          options: [],
          correctIndex: null,
          acceptedAnswers: ['   '],
          explanation: 'Missing accepted answers.',
        },
        {
          // Invalid true_false with out-of-range correctIndex -> rejected
          type: 'true_false',
          question: 'Invalid TF?',
          options: ['True', 'False'],
          correctIndex: 2,
          acceptedAnswers: [],
          explanation: 'Invalid index.',
        },
      ],
    };

    const processed = validateAndProcessQuiz(rawMixedQuiz, 5, () => 0.25, 'mixed');
    assert.equal(processed.questions.length, 3);
    assert.deepEqual(processed.tags, ['Biology', 'Cells']);

    const [qMcq, qTf, qFill] = processed.questions;
    assert.equal(qMcq.type, 'mcq');
    assert.equal(qMcq.options[qMcq.correctIndex], 'Chloroplast');

    assert.equal(qTf.type, 'true_false');
    assert.deepEqual(qTf.options, ['True', 'False']);
    assert.equal(qTf.correctIndex, 0);

    assert.equal(qFill.type, 'fill_blank');
    assert.deepEqual(qFill.options, []);
    assert.equal(qFill.correctIndex, null);
    assert.deepEqual(qFill.acceptedAnswers, ['ATP', 'adenosine triphosphate']);
  });

  it('throws 422 when fewer than 3 valid questions survive validation', () => {
    assert.throws(
      () =>
        validateAndProcessQuiz(
          {
            title: 'Too Few',
            questions: [
              {
                type: 'mcq',
                question: 'Only one?',
                options: ['A', 'B', 'C', 'D'],
                correctIndex: 0,
                acceptedAnswers: [],
                explanation: 'Exp',
              },
            ],
          },
          5
        ),
      (err) => err.statusCode === 422
    );
  });

  it('strips correctIndex, acceptedAnswers, and explanation when sanitizing quiz for client', () => {
    const sanitized = sanitizeQuizForClient({
      _id: 'quiz123',
      title: 'Security Check',
      sourceType: 'topic',
      difficulty: 'medium',
      questionMode: 'mixed',
      createdAt: new Date(),
      questions: [
        {
          _id: 'q1',
          type: 'mcq',
          question: 'Legacy or MCQ?',
          options: ['A', 'B', 'C', 'D'],
          correctIndex: 2,
          acceptedAnswers: [],
          explanation: 'Secret answer explanation',
        },
        {
          _id: 'q2',
          type: 'fill_blank',
          question: 'Water formula is ___.',
          options: [],
          correctIndex: null,
          acceptedAnswers: ['H2O'],
          explanation: 'Secret fill explanation',
        },
      ],
    });

    assert.equal(sanitized.questionMode, 'mixed');
    assert.equal(sanitized.questions[0].type, 'mcq');
    assert.equal(sanitized.questions[0].correctIndex, undefined);
    assert.equal(sanitized.questions[0].acceptedAnswers, undefined);
    assert.equal(sanitized.questions[0].explanation, undefined);

    assert.equal(sanitized.questions[1].type, 'fill_blank');
    assert.equal(sanitized.questions[1].correctIndex, undefined);
    assert.equal(sanitized.questions[1].acceptedAnswers, undefined);
    assert.equal(sanitized.questions[1].explanation, undefined);
  });

  it('normalizes and grades mixed formats including case-insensitive fill_blank and misconceptionCount', () => {
    assert.equal(normalizeFillBlankText('  Adenosine   Triphosphate!! '), 'adenosine triphosphate');

    const questions = [
      {
        // Legacy question without explicit type defaults cleanly to 'mcq'
        _id: 'q1',
        question: 'Legacy MCQ',
        options: ['A', 'B', 'C', 'D'],
        correctIndex: 2,
        explanation: 'C is right.',
      },
      {
        _id: 'q2',
        type: 'true_false',
        question: 'Earth orbits the Sun.',
        options: ['True', 'False'],
        correctIndex: 0,
        explanation: 'Heliocentric model.',
      },
      {
        _id: 'q3',
        type: 'fill_blank',
        question: 'The chemical symbol for gold is ___.',
        options: [],
        correctIndex: null,
        acceptedAnswers: ['Au', 'aurum'],
        explanation: 'Au comes from Latin aurum.',
      },
      {
        _id: 'q4',
        type: 'fill_blank',
        question: 'Capital of France is ___.',
        options: [],
        correctIndex: null,
        acceptedAnswers: ['Paris'],
        explanation: 'Paris is the capital.',
      },
    ];

    const graded = gradeQuizAttempt(
      questions,
      [1, 0, '  au! ', 'Lyon'],
      ['high', 'high', 'medium', 'high']
    );

    assert.equal(graded.score, 2); // q2 + q3 correct
    assert.equal(graded.totalQuestions, 4);
    assert.equal(graded.percentage, 50);
    // q1 wrong + high confidence = misconception #1; q4 wrong + high confidence = misconception #2
    assert.equal(graded.misconceptionCount, 2);

    assert.equal(graded.results[0].isCorrect, false);
    assert.equal(graded.results[0].isMisconception, true);
    assert.equal(graded.results[1].isCorrect, true);
    assert.equal(graded.results[1].isMisconception, false);
    assert.equal(graded.results[2].isCorrect, true);
    assert.deepEqual(graded.results[2].acceptedAnswers, ['Au', 'aurum']);
    assert.equal(graded.results[3].isCorrect, false);
    assert.equal(graded.results[3].isMisconception, true);
  });

  it('supports dedicated true_false and fill_blank modes including small 1-2 question quizzes', () => {
    const tfQuiz = validateAndProcessQuiz(
      {
        title: 'TF Drill',
        tags: ['Logic'],
        questions: [
          {
            type: 'true_false',
            question: 'HTTP 404 indicates Not Found.',
            options: ['Yes', 'No'],
            correctIndex: 0,
            acceptedAnswers: [],
            explanation: '404 is Not Found.',
          },
          {
            type: 'true_false',
            question: 'UDP guarantees ordered packet delivery.',
            options: ['True', 'False'],
            correctIndex: 1,
            acceptedAnswers: [],
            explanation: 'TCP guarantees order, not UDP.',
          },
        ],
      },
      2,
      Math.random,
      'true_false'
    );
    assert.equal(tfQuiz.questions.length, 2);
    assert.equal(tfQuiz.questions[0].type, 'true_false');
    assert.deepEqual(tfQuiz.questions[0].options, ['True', 'False']);

    const fbQuiz = validateAndProcessQuiz(
      {
        title: 'Fill Blank Drill',
        tags: ['Web'],
        questions: [
          {
            type: 'fill_blank',
            question: 'The default HTTPS port is',
            options: [],
            correctIndex: null,
            acceptedAnswers: ['443'],
            explanation: 'HTTPS runs on port 443.',
          },
        ],
      },
      1,
      Math.random,
      'fill_blank'
    );
    assert.equal(fbQuiz.questions.length, 1);
    assert.equal(fbQuiz.questions[0].type, 'fill_blank');
    assert.match(fbQuiz.questions[0].question, /___/);
  });

  it('chunks requests >20 questions into batches up to 120 with global deduplication', async () => {
    assert.equal(clampQuestionCount(0), 1);
    assert.equal(clampQuestionCount(200), 120);

    const observedBatches = [];
    let counter = 0;

    const result = await generateValidatedQuiz({
      sourceType: 'topic',
      content: 'Distributed Systems',
      numQuestions: 45,
      difficulty: 'medium',
      questionMode: 'mcq',
      _batchFetcher: async ({ batchCount, avoidQuestions }) => {
        observedBatches.push({ batchCount, avoidCount: avoidQuestions.length });
        const questions = [];
        for (let i = 0; i < batchCount; i += 1) {
          counter += 1;
          questions.push({
            type: 'mcq',
            question: `Distributed question #${counter}?`,
            options: ['Opt A', 'Opt B', 'Opt C', 'Opt D'],
            correctIndex: 0,
            acceptedAnswers: [],
            explanation: `Explanation ${counter}`,
          });
        }
        return {
          title: 'Distributed Systems Mega Quiz',
          tags: ['Systems', 'Consensus'],
          questions,
        };
      },
    });

    assert.equal(result.questions.length, 45);
    assert.deepEqual(
      observedBatches.map((b) => b.batchCount),
      [20, 20, 5]
    );
    assert.equal(observedBatches[1].avoidCount, 20);
    assert.equal(observedBatches[2].avoidCount, 40);
  });
});
