import { reviews } from '../src/data/reviews.ts'
import { classifyReview } from '../server/review.mjs'
const correct = reviews.filter(
  ({ text, stars, expected }) => classifyReview({ text, stars }) === expected,
).length
console.log(
  JSON.stringify({ accuracy: correct / reviews.length, correct, total: reviews.length, mode: 'local' }),
)
