// Suggested subline text, keyed by keywords in the student's major.
// Purely additive: a student can always keep the factual "Major · Class of Year" subline instead.
interface Category { match: RegExp; taglines: string[] }

const CATEGORIES: Category[] = [
  {
    match: /computer science|software|data science|machine learning|\bai\b|artificial intelligence|information science/i,
    taglines: ['Building things that ship', 'Turning coffee into code', 'Shipping software, chasing edge cases', 'Debugging the universe, one commit at a time'],
  },
  {
    match: /engineering/i,
    taglines: ['Designing what gets built next', 'Solving problems people haven’t had yet', 'Prototyping the future', 'Making it work, then making it elegant'],
  },
  {
    match: /business|finance|accounting|economics|marketing/i,
    taglines: ['Building the business case', 'Numbers first, instincts second', 'Turning strategy into spreadsheets', 'Closing the gap between plan and execution'],
  },
  {
    match: /biology|chemistry|neuroscience|molecular|kinesiology|health|medicine|nursing/i,
    taglines: ['Asking why the cell does that', 'Future clinician in training', 'Curious how living things work', 'Research now, bedside later'],
  },
  {
    match: /art|design|music|theatre|theater|film|media|journalism/i,
    taglines: ['Making the idea visible', 'Telling stories people remember', 'Designing for how it feels, not just how it looks', 'Creating on deadline, improving after'],
  },
  {
    match: /psychology|sociology|political science|anthropology|history|\benglish\b|linguistics/i,
    taglines: ['Studying why people do what they do', 'Finding the pattern in the noise', 'Asking the question behind the question', 'Writing it down so it makes sense'],
  },
  {
    match: /math|statistics|physics/i,
    taglines: ['Finding the proof, then the point', 'Comfortable where the models break down', 'Making sense of numbers nobody else wants to touch'],
  },
];

const GENERIC = ['Always building toward something', 'Learning in public', 'Open to what’s next', 'Figuring it out, on purpose'];

// Returns a small rotating pool of tagline ideas for the subline field; always includes a couple of generic ones.
export function suggestTaglines(major: string | null | undefined): string[] {
  const hit = CATEGORIES.find((c) => c.match.test((major ?? '').trim()));
  return hit ? [...hit.taglines, ...GENERIC.slice(0, 2)] : GENERIC;
}
