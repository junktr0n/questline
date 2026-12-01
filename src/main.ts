// Placeholder until the quiz UI lands (plan step 3).
import { SHORT_QUIZ } from './data/questions';

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `<h1>Questline</h1><p>${SHORT_QUIZ.length} questions coming soon.</p>`;
