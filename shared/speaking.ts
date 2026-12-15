// Speaking coach content: frameworks, cue cards, pronunciation drills, examiner prompt. Original material for Bandmate.

export type Framework = { part: 1 | 2 | 3; name: string; time: string; steps: { k: string; what: string }[]; question: string; b6: string; b8: string; why: string[] };
export const FRAMEWORKS: Framework[] = [
  {
    part: 1, name: 'Answer, reason, example, nuance', time: '15–25 seconds',
    steps: [
      { k: 'Answer', what: 'Say yes, no or which one in the first breath. No warm-up.' },
      { k: 'Reason', what: 'One clear because-clause.' },
      { k: 'Example', what: 'A tiny, specific detail from your life: a place, a day, a person.' },
      { k: 'Nuance', what: 'A small turn: "although", "these days", "unless". This is where Band 7+ grammar shows.' },
    ],
    question: 'Do you prefer mornings or evenings?',
    b6: 'I prefer mornings. Because in the morning I am more fresh and I can study better. Yes, I think mornings are better for me.',
    b8: "Mornings, definitely. My head's clearest before about ten, so that's when I do anything that needs real concentration — last week I got through a whole chapter of statistics before breakfast. That said, on weekends I'm a completely different person and barely function before noon.",
    why: ['Opens with the answer, not "I prefer"', 'Natural collocations: "head\'s clearest", "real concentration"', 'Specific example with a time marker', 'Contrast ("That said") shows range without sounding rehearsed'],
  },
  {
    part: 2, name: 'Four-quadrant story spine', time: '1:30–2:00',
    steps: [
      { k: 'Set the scene', what: 'What, when, where, who — 20 seconds. Anchor it in a real moment.' },
      { k: 'The turn', what: 'What happened or what made it matter. Past tenses, sequence words.' },
      { k: 'Detail', what: 'One vivid sensory or emotional detail. Slow down here.' },
      { k: 'Reflection', what: 'Why it stayed with you, and how you see it now. Finish on this, not on "that\'s all".' },
    ],
    question: 'Describe a skill you learned outside school.',
    b6: 'I want to talk about cooking. I learned cooking when I was eighteen. My mother taught me. Cooking is very useful skill. I cook rice and chicken. It was difficult at first but now it is easy. I think cooking is important for everyone. That is all.',
    b8: "The skill I'd pick is cooking, and specifically learning to cook without a recipe. It started the summer before university, when my mum, half joking, announced she was going on strike. For the first fortnight I followed videos to the letter and still managed to burn most things. The turning point was a disastrous attempt at a curry — I'd added far too much chilli, and instead of binning it, she showed me how to rescue it with yoghurt and a bit of sugar. That's when it clicked that cooking is about tasting and adjusting rather than obeying instructions. These days it's how I unwind, and honestly, I think it taught me more about patience than anything I studied that year.",
    why: ['Signposts the structure without announcing it', 'Narrative tenses: past perfect "I\'d added"', 'One vivid scene carries the talk', 'Ends with reflection, the strongest Band 8 move'],
  },
  {
    part: 3, name: 'Concede, distinguish, impact, future', time: '30–60 seconds',
    steps: [
      { k: 'Concede', what: 'Acknowledge the obvious view first: "It\'s true that…".' },
      { k: 'Distinguish', what: 'Split the question: it depends on who, where, or what kind.' },
      { k: 'Impact', what: 'Move from individuals to society: economy, families, cities.' },
      { k: 'Future', what: 'Speculate with modals and conditionals: "If this continues, we might…".' },
    ],
    question: 'Should schools teach practical skills like cooking and budgeting?',
    b6: 'Yes, I think schools should teach practical skills. Because many young people cannot cook or manage money. It is very important for their future. So schools must teach these skills.',
    b8: "It's true that a lot of young adults leave school unable to budget or cook a basic meal, so the argument is hard to dismiss. But I'd distinguish between skills that families can reasonably pass on and ones that really need structured teaching — personal finance falls into the second group, because the stakes are high and many parents never learned it themselves. At a societal level, financially literate citizens are less likely to fall into debt, which takes pressure off public services. If more countries made it compulsory, we might see that effect within a generation.",
    why: ['Concession before argument sounds balanced', 'A distinction is the clearest signal of Band 8 coherence', 'Abstract nouns: "financially literate citizens", "public services"', 'Second conditional for speculation'],
  },
];

export type CueCard = { id: string; theme: string; topic: string; bullets: string[]; part3: string[] };
const c = (id: string, theme: string, topic: string, bullets: string[], part3: string[]): CueCard => ({ id, theme, topic, bullets, part3 });
const STD = (a: string, b: string, cc: string) => [a, b, cc];
export const CUE_CARDS: CueCard[] = [
  c('c01', 'People', 'Describe a person who taught you something important', STD('who this person is', 'what they taught you', 'how they taught it').concat('and explain why it was important to you'), ['Who are better teachers: parents or professional teachers?', 'Is it easier to learn from people older or younger than you?', 'How has the role of teachers changed with technology?']),
  c('c02', 'People', 'Describe someone you know who is very good at their job', STD('who the person is', 'what job they do', 'how you know them').concat('and explain why you think they are good at it'), ['What makes someone good at their job?', 'Should salaries reflect how useful a job is to society?', 'Will people change careers more often in the future?']),
  c('c03', 'People', 'Describe a neighbour you have had', STD('who they were', 'how long you lived near them', 'what they were like').concat('and explain how you felt about them'), ['Are neighbours as important as they used to be?', 'How can cities help people know their neighbours?', 'Is it better to live in a close community or to have privacy?']),
  c('c04', 'People', 'Describe a child you know who is very curious', STD('who the child is', 'how you know them', 'what they are curious about').concat('and explain how adults respond to their questions'), ['Do schools encourage curiosity or discourage it?', 'Why do people become less curious as they get older?', 'Is curiosity more important than intelligence?']),
  c('c05', 'Places', 'Describe a quiet place you like to go to', STD('where it is', 'how often you go there', 'what you do there').concat('and explain why you like it'), ['Why do people need quiet places?', 'Are cities becoming noisier?', 'Should governments protect quiet public spaces?']),
  c('c06', 'Places', 'Describe a building you find interesting', STD('where it is', 'what it looks like', 'what it is used for').concat('and explain why you find it interesting'), ['Should old buildings be preserved or replaced?', 'What makes a building beautiful?', 'Who should decide what is built in a city?']),
  c('c07', 'Places', 'Describe a city you would like to live in for a while', STD('which city it is', 'how you know about it', 'what you would do there').concat('and explain why you would like to live there'), ['Why do young people move to big cities?', 'What problems do growing cities face?', 'Will remote work change where people live?']),
  c('c08', 'Places', 'Describe a natural place you visited', STD('where it was', 'when you went', 'who you went with').concat('and explain what made it memorable'), ['How can tourism damage natural places?', 'Should some natural areas be closed to visitors?', 'Do children spend enough time in nature?']),
  c('c09', 'Places', 'Describe a café or restaurant you enjoy', STD('where it is', 'what it serves', 'who you usually go with').concat('and explain why you like it'), ['Why do people eat out more than before?', 'How has food culture changed in your country?', 'Should restaurants be required to show calorie counts?']),
  c('c10', 'Objects', 'Describe something you own that you would not sell', STD('what it is', 'how you got it', 'how long you have had it').concat('and explain why it matters to you'), ['Why do people keep things they never use?', 'Is our society too focused on owning things?', 'How has online shopping changed what we buy?']),
  c('c11', 'Objects', 'Describe a piece of technology you find difficult to use', STD('what it is', 'when you use it', 'what is difficult about it').concat('and explain how you feel about it'), ['Is technology making life simpler or more complicated?', 'Should older people be helped to learn new technology?', 'Who is responsible for making products easy to use?']),
  c('c12', 'Objects', 'Describe a book you would recommend', STD('what the book is', 'what it is about', 'when you read it').concat('and explain why you would recommend it'), ['Do people read less than they used to?', 'Are e-books better than printed books?', 'Should children be made to read classics at school?']),
  c('c13', 'Objects', 'Describe a gift you gave that took effort to choose', STD('what the gift was', 'who you gave it to', 'why it took effort').concat('and explain how the person reacted'), ['Is giving gifts becoming too commercial?', 'Are experiences better gifts than objects?', 'How do gift-giving customs differ between cultures?']),
  c('c14', 'Experiences', 'Describe a time you changed your mind about something', STD('what it was about', 'what you thought before', 'what made you change').concat('and explain how you feel about it now'), ['Why do people find it hard to change their opinions?', 'Does social media make people more stubborn?', 'Should politicians be praised for changing their minds?']),
  c('c15', 'Experiences', 'Describe a time you were very busy', STD('when it was', 'what you had to do', 'how you managed').concat('and explain how you felt afterwards'), ['Are people busier today than in the past?', 'Is being busy a sign of success?', 'How can employers reduce stress at work?']),
  c('c16', 'Experiences', 'Describe a time you waited for something special', STD('what you waited for', 'how long you waited', 'what you did while waiting').concat('and explain how you felt when it happened'), ['Are people less patient than before?', 'Does instant delivery change how we value things?', 'Is patience something that can be taught?']),
  c('c17', 'Experiences', 'Describe a mistake that taught you something', STD('what the mistake was', 'when it happened', 'what the consequences were').concat('and explain what you learned'), ['Should schools let children make mistakes?', 'Why are some people afraid of failure?', 'Do companies benefit from employees who take risks?']),
  c('c18', 'Experiences', 'Describe a journey that did not go as planned', STD('where you were going', 'what went wrong', 'how you dealt with it').concat('and explain how you feel about it now'), ['Why do people enjoy travelling?', 'How has travel changed in the last twenty years?', 'Should air travel be more expensive to protect the environment?']),
  c('c19', 'Experiences', 'Describe a celebration you enjoyed', STD('what was celebrated', 'where it took place', 'who was there').concat('and explain why you enjoyed it'), ['Are traditional celebrations losing importance?', 'Why do some people dislike big parties?', 'Should public holidays be religious or secular?']),
  c('c20', 'Experiences', 'Describe a time you helped someone', STD('who you helped', 'what the situation was', 'how you helped').concat('and explain how it made you feel'), ['Should volunteering be compulsory for students?', 'Do people help strangers less in cities?', 'What role should charities play compared with governments?']),
  c('c21', 'Activities', 'Describe a hobby you would like to start', STD('what it is', 'how you learned about it', 'what you would need').concat('and explain why you have not started yet'), ['Why are hobbies important for adults?', 'Are hobbies becoming more expensive?', 'Can a hobby become a career?']),
  c('c22', 'Activities', 'Describe a sport you enjoy watching', STD('what sport it is', 'where you watch it', 'who you watch it with').concat('and explain why you enjoy watching it'), ['Why do professional athletes earn so much?', 'Should governments fund elite sport or community sport?', 'Is watching sport a waste of time?']),
  c('c23', 'Activities', 'Describe a time you learned something online', STD('what you learned', 'which website or platform you used', 'how long it took').concat('and explain how useful it was'), ['Will online learning replace universities?', 'How reliable is information on the internet?', 'What skills do people need to learn online effectively?']),
  c('c24', 'Activities', 'Describe a game you played as a child', STD('what the game was', 'who you played with', 'where you played').concat('and explain why you remember it'), ['How have children\'s games changed?', 'Are video games good for children?', 'Should playtime be part of the school day?']),
  c('c25', 'Ideas', 'Describe a law you think your country should introduce', STD('what the law is', 'who it would affect', 'how it would work').concat('and explain why you think it is needed'), ['How do governments decide which laws to make?', 'Are laws or education better at changing behaviour?', 'Should young people be involved in politics?']),
  c('c26', 'Ideas', 'Describe an invention that changed daily life', STD('what it is', 'when it was invented', 'how people use it').concat('and explain how it changed daily life'), ['Which inventions have done more harm than good?', 'Will robots take over household chores?', 'Who benefits most from new technology?']),
  c('c27', 'Ideas', 'Describe a piece of advice you received', STD('what the advice was', 'who gave it to you', 'when you received it').concat('and explain whether you followed it'), ['Do young people listen to advice from older people?', 'Is professional advice always better than advice from friends?', 'Why do people ask the internet for advice?']),
  c('c28', 'Ideas', 'Describe a goal you have not achieved yet', STD('what the goal is', 'when you set it', 'what you have done so far').concat('and explain why you have not achieved it yet'), ['Is it important to set goals?', 'Why do people give up on their goals?', 'Should schools teach goal-setting?']),
  c('c29', 'Media', 'Describe a news story that interested you', STD('what the story was', 'where you saw it', 'when it happened').concat('and explain why it interested you'), ['Do people trust the news less than before?', 'Should news be free?', 'How does social media affect the way news spreads?']),
  c('c30', 'Media', 'Describe a film that made you think', STD('what the film was', 'when you watched it', 'what it was about').concat('and explain what it made you think about'), ['Do films reflect society or shape it?', 'Is cinema dying because of streaming?', 'Should governments fund their national film industry?']),
  c('c31', 'Media', 'Describe an advertisement you remember', STD('what it advertised', 'where you saw it', 'what it showed').concat('and explain why you remember it'), ['Should advertising to children be banned?', 'How has advertising changed with social media?', 'Do advertisements give a false picture of life?']),
  c('c32', 'Media', 'Describe a song or piece of music that is special to you', STD('what it is', 'when you first heard it', 'what it sounds like').concat('and explain why it is special'), ['Why do people\'s music tastes change with age?', 'Should music be a compulsory school subject?', 'How has streaming changed the music industry?']),
  c('c33', 'Environment', 'Describe a change you made to live more sustainably', STD('what the change was', 'when you made it', 'how difficult it was').concat('and explain why you made it'), ['Are individuals or companies more responsible for climate change?', 'Should plastic packaging be banned?', 'Will people accept higher prices for greener products?']),
  c('c34', 'Environment', 'Describe an animal you find interesting', STD('what animal it is', 'where you have seen it', 'what it is like').concat('and explain why you find it interesting'), ['Should zoos exist?', 'Why do people keep pets?', 'How can endangered species be protected?']),
];
export const CUE_THEMES = [...new Set(CUE_CARDS.map(x => x.theme))];

export const PART1_TOPICS: { topic: string; qs: string[] }[] = [
  { topic: 'Home', qs: ['Do you live in a house or a flat?', 'What is your favourite room, and why?', 'Would you like to move somewhere else in future?'] },
  { topic: 'Work or study', qs: ['What do you do?', 'What do you like most about it?', 'Is there anything you would change about it?'] },
  { topic: 'Weekends', qs: ['How do you usually spend your weekends?', 'Were your weekends different when you were a child?', 'Do you ever work at weekends?'] },
  { topic: 'Weather', qs: ['What kind of weather do you like?', 'Does the weather affect your mood?', 'Has the weather where you live changed?'] },
  { topic: 'Phones', qs: ['How often do you use your phone?', 'What do you use it for most?', 'Could you live without a smartphone for a week?'] },
  { topic: 'Walking', qs: ['Do you walk much in your daily life?', 'Where do you like to go for a walk?', 'Is your city a good place for walking?'] },
  { topic: 'Music', qs: ['What kind of music do you listen to?', 'Do you listen to music while you work?', 'Have you ever learned an instrument?'] },
  { topic: 'Friends', qs: ['Do you prefer a few close friends or many friends?', 'How do you usually keep in touch?', 'Have you made friends online?'] },
  { topic: 'Food', qs: ['What did you eat for breakfast today?', 'Do you enjoy cooking?', 'Is there a food you disliked as a child but like now?'] },
  { topic: 'Mornings', qs: ['Do you prefer mornings or evenings?', 'What is the first thing you do in the morning?', 'Do you use an alarm clock?'] },
];

// ---- Pronunciation lab ----
export const WORD_STRESS: { word: string; syl: string[]; stress: number; note: string }[] = [
  { word: 'photograph', syl: ['PHO', 'to', 'graph'], stress: 0, note: 'First syllable.' },
  { word: 'photographer', syl: ['pho', 'TO', 'gra', 'pher'], stress: 1, note: 'Adding -er pulls stress forward one syllable.' },
  { word: 'photographic', syl: ['pho', 'to', 'GRA', 'phic'], stress: 2, note: '-ic words stress the syllable before it.' },
  { word: 'economy', syl: ['e', 'CO', 'no', 'my'], stress: 1, note: 'Second syllable.' },
  { word: 'economic', syl: ['e', 'co', 'NO', 'mic'], stress: 2, note: '-ic again: stress just before.' },
  { word: 'develop', syl: ['de', 'VE', 'lop'], stress: 1, note: 'Second syllable, never "DE-velop".' },
  { word: 'comfortable', syl: ['COMF', 'ta', 'ble'], stress: 0, note: 'Three syllables when spoken: the "or" disappears.' },
  { word: 'environment', syl: ['en', 'VI', 'ron', 'ment'], stress: 1, note: 'Second syllable; the "n" before -ment is light.' },
  { word: 'necessary', syl: ['NE', 'ce', 'ssa', 'ry'], stress: 0, note: 'First syllable.' },
  { word: 'technology', syl: ['tech', 'NO', 'lo', 'gy'], stress: 1, note: '-ology words stress the syllable before -logy.' },
  { word: 'specific', syl: ['spe', 'CI', 'fic'], stress: 1, note: 'Second syllable; keep the first vowel short.' },
  { word: 'interesting', syl: ['IN', 'tres', 'ting'], stress: 0, note: 'Three syllables in natural speech.' },
  { word: 'record (noun)', syl: ['RE', 'cord'], stress: 0, note: 'Nouns stress the first syllable…' },
  { word: 'record (verb)', syl: ['re', 'CORD'], stress: 1, note: '…verbs the second. Same for present, increase, object.' },
  { word: 'education', syl: ['e', 'du', 'CA', 'tion'], stress: 2, note: '-tion words stress the syllable before it.' },
  { word: 'available', syl: ['a', 'VAI', 'la', 'ble'], stress: 1, note: 'Second syllable.' },
];
export const MINIMAL_PAIRS: { sound: string; pairs: [string, string][]; tip: string }[] = [
  { sound: '/ɪ/ vs /iː/', pairs: [['ship', 'sheep'], ['live', 'leave'], ['fill', 'feel'], ['bit', 'beat']], tip: 'Short /ɪ/ is relaxed; long /iː/ spreads the lips and lasts longer.' },
  { sound: '/θ/ vs /s/', pairs: [['think', 'sink'], ['thick', 'sick'], ['path', 'pass'], ['mouth', 'mouse']], tip: 'For /θ/ the tongue tip touches the top teeth and air flows over it.' },
  { sound: '/v/ vs /w/', pairs: [['vine', 'wine'], ['vest', 'west'], ['veil', 'whale'], ['vet', 'wet']], tip: '/v/ uses top teeth on the bottom lip; /w/ rounds both lips without teeth.' },
  { sound: '/l/ vs /r/', pairs: [['light', 'right'], ['long', 'wrong'], ['glass', 'grass'], ['collect', 'correct']], tip: 'For /l/ the tongue tip touches behind the teeth; for /r/ it touches nothing.' },
  { sound: '/æ/ vs /e/', pairs: [['bad', 'bed'], ['man', 'men'], ['sat', 'set'], ['had', 'head']], tip: 'Open the jaw wider for /æ/.' },
  { sound: 'Final consonants', pairs: [['cap', 'cab'], ['bet', 'bed'], ['back', 'bag'], ['price', 'prize']], tip: 'Vowels are longer before voiced endings: "cab" is longer than "cap".' },
];
export type Contour = 'rise' | 'fall' | 'fall-rise' | 'rise-fall';
export const INTONATION: { kind: string; contour: Contour; example: string; note: string }[] = [
  { kind: 'Statements', contour: 'fall', example: 'I grew up near the coast.', note: 'Falling tone signals you have finished and you are sure.' },
  { kind: 'Wh- questions', contour: 'fall', example: 'Where did you grow up?', note: 'Questions with what, where, why usually fall.' },
  { kind: 'Yes/no questions', contour: 'rise', example: 'Have you ever been there?', note: 'Rise at the end invites an answer.' },
  { kind: 'Lists', contour: 'rise', example: 'We had bread, cheese, olives, and fruit.', note: 'Rise on each item, fall on the last one.' },
  { kind: 'Question tags (checking)', contour: 'fall', example: "It's quite expensive, isn't it?", note: 'Falling tag: you expect agreement.' },
  { kind: 'Reservation', contour: 'fall-rise', example: "It's a nice idea… in theory.", note: 'Fall-rise suggests "but": useful in Part 3 concessions.' },
  { kind: 'Strong feeling', contour: 'rise-fall', example: 'It was absolutely incredible.', note: 'Rise-fall on the key word sounds emphatic, not flat.' },
];
export const CHUNKING: { plain: string; chunked: string }[] = [
  { plain: 'The main reason I chose this course is that it combines theory with a lot of practical work.', chunked: 'The main reason I chose this course / is that it combines theory / with a lot of practical work.' },
  { plain: 'If more people worked from home the city centre would probably feel much quieter during the week.', chunked: 'If more people worked from home, / the city centre would probably feel / much quieter during the week.' },
  { plain: 'What surprised me most was how quickly the children picked up the rules of the game.', chunked: 'What surprised me most / was how quickly the children / picked up the rules of the game.' },
  { plain: 'Although it was raining heavily we decided to walk the last two kilometres to the village.', chunked: 'Although it was raining heavily, / we decided to walk / the last two kilometres / to the village.' },
];
export const CONTRASTIVE: { sentence: string; stress: string; meaning: string }[] = [
  { sentence: 'I didn\'t say she took the money.', stress: 'I', meaning: 'Someone else said it.' },
  { sentence: 'I didn\'t say she took the money.', stress: 'say', meaning: 'I implied it, but didn\'t say it.' },
  { sentence: 'I didn\'t say she took the money.', stress: 'she', meaning: 'Someone else took it.' },
  { sentence: 'I didn\'t say she took the money.', stress: 'money', meaning: 'She took something else.' },
];

export const FILLERS = ['um', 'uh', 'erm', 'like', 'you know', 'actually', 'basically', 'i mean', 'sort of', 'kind of'];
export function fillerCount(text: string) {
  const t = ' ' + text.toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ') + ' ';
  const out: Record<string, number> = {};
  for (const f of FILLERS) { const n = t.split(` ${f} `).length - 1; if (n) out[f] = n; }
  return out;
}

/** A fresh Part 1-2-3 bundle for an external voice examiner session. */
export function bundle(seed = Date.now()) {
  const r = (n: number, k: number) => Math.floor(((seed / 1000) * (k + 7) * 9301 + 49297) % 233280 / 233280 * n);
  const p1 = [PART1_TOPICS[r(PART1_TOPICS.length, 1)], PART1_TOPICS[r(PART1_TOPICS.length, 2)]];
  if (p1[0] === p1[1]) p1[1] = PART1_TOPICS[(PART1_TOPICS.indexOf(p1[0]) + 3) % PART1_TOPICS.length];
  const card = CUE_CARDS[r(CUE_CARDS.length, 3)];
  return { p1, card };
}
export function examinerPrompt(b: ReturnType<typeof bundle>) {
  return `You are a strict, experienced speaking examiner running a timed IELTS-style Academic speaking test by voice. Stay in role the whole time.

Rules:
- Speak only as the examiner. Short, neutral turns. Never praise, coach or correct during the test.
- Part 1 (4-5 minutes): ask these questions one at a time, adding a natural follow-up only if an answer is very short.
${b.p1.map(t => `  Topic "${t.topic}": ${t.qs.join(' / ')}`).join('\n')}
- Part 2: read the cue card aloud, tell me I have one minute to prepare, stay silent for exactly 60 seconds, then say "Please begin" and let me speak for up to 2 minutes without interrupting. Stop me at 2 minutes. Ask one short rounding-off question.
  Cue card: "${b.card.topic}. You should say: ${b.card.bullets.join('; ')}."
- Part 3 (4-5 minutes): discuss these, pushing for depth with "Why?", "Can you give an example?", "How might that change?":
${b.card.part3.map(q => `  - ${q}`).join('\n')}
- After Part 3, step out of role and give a written-style report:
  1. A band (0-9, half bands allowed) for each criterion: Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, Pronunciation. Judge strictly against the public band descriptors; between two bands, give the lower.
  2. Two quoted examples from my answers for each criterion (what I actually said), with a better version.
  3. The overall speaking band (mean of the four, rounded to the nearest half).
  4. The three changes that would raise my band most.
Start now with: "Good morning. My name is the examiner. Can you tell me your full name, please?"`;
}

export const UPGRADE_SYSTEM = `You are a speaking coach for IELTS-style Academic Speaking candidates aiming for Band 8+. You upgrade a candidate's spoken answer so it sounds natural, fluent and spoken (not written): contractions, natural discourse markers, idiomatic but not forced collocations, a range of grammar, and a clear structure for the part.

Return only JSON, no text outside it:
{"part":1|2|3,
 "estimate":{"FC":0,"LR":0,"GRA":0,"P":null},
 "upgraded":"the full answer rewritten at Band 8+, same ideas and facts, spoken style, right length for the part",
 "phrases":[{"original":"words from the answer","upgrade":"better collocation or idiom","note":"why it's better, one sentence"}],
 "grammar":[{"original":"","fix":"","note":""}],
 "signposts":["discourse markers or structuring phrases that would help this answer"],
 "tip":"the single most useful change, one sentence"}
Rules: 3-8 phrases, 0-5 grammar fixes (only real errors or range upgrades), 3-5 signposts. "original" fields must be copied from the candidate's answer. Bands are whole numbers 0-9 judged strictly from the text only; Pronunciation is null because you cannot hear it. Never invent personal facts the candidate did not give.`;
