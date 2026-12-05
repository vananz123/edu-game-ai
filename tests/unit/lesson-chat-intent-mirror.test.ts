import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import {
  classifyLessonChatIntent,
  explicitQuestionCount
} from '../../src/services/lesson/lesson-chat';
import type { LessonChatComposerMode } from '../../src/shared/lesson-types';

const rendererFile = join(__dirname, '../../src/renderer/shared/lesson-chat-intent.js');
const rendererContext = createContext({});
runInContext(readFileSync(rendererFile, 'utf8'), rendererContext, { filename: rendererFile });

const intentCases: Array<{
  question: string;
  mode?: LessonChatComposerMode;
  expected: 'answer' | 'question_set';
}> = [
  { question: 'Tạo 8 câu hỏi trắc nghiệm về quang hợp', expected: 'question_set' },
  { question: 'Trò chơi trong bài là gì?', expected: 'answer' },
  { question: 'Giúp tôi tạo trò chơi', expected: 'question_set' },
  { question: 'Soạn bộ câu hỏi về quang hợp', mode: 'answer', expected: 'answer' },
  { question: 'Mục tiêu là gì?', mode: 'question_set', expected: 'question_set' }
];

for (const { question, mode, expected } of intentCases) {
  assert.equal(classifyLessonChatIntent(question, mode), expected, `main intent: ${question}`);
  const rendererIntent = runInContext(
    `lessonChatIntentOf(${JSON.stringify(question)}, ${JSON.stringify(mode || 'auto')})`,
    rendererContext
  );
  assert.equal(rendererIntent, expected, `renderer intent: ${question}`);
}

const countCases: Array<{ question: string; expected: number | null }> = [
  { question: 'cho tôi 8 câu hỏi', expected: 8 },
  { question: '99 câu hỏi', expected: 30 },
  { question: '0 câu hỏi', expected: 1 },
  { question: 'Soạn bộ câu hỏi về quang hợp', expected: null }
];

for (const { question, expected } of countCases) {
  assert.equal(explicitQuestionCount(question), expected, `main count: ${question}`);
  const rendererCount = runInContext(
    `lessonChatStatedCount(${JSON.stringify(question)})`,
    rendererContext
  );
  assert.equal(rendererCount, expected, `renderer count: ${question}`);
}

console.log('lesson-chat intent mirror tests passed');
