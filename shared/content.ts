// Original practice content. Written for Bandmate; not taken from any past paper.
export type Series = { name: string; values: number[] };
export type Task1 = {
  id: string; type: 'line' | 'bar' | 'pie' | 'table';
  title: string; unit: string; labels: string[]; series: Series[];
};
export type Task2 = { id: string; kind: string; text: string };

const T1_INTRO = 'Summarise the information by selecting and reporting the main features, and make comparisons where relevant.';
export const T1_TAIL = T1_INTRO + ' Write at least 150 words.';
export const T2_TAIL = 'Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.';

export const task1: Task1[] = [
  { id: 'l1', type: 'line', title: 'Average daily minutes spent reading for pleasure by adults in one country, 2000-2020', unit: 'minutes',
    labels: ['2000', '2005', '2010', '2015', '2020'],
    series: [{ name: 'Printed books', values: [28, 25, 19, 14, 11] }, { name: 'E-books', values: [0, 2, 8, 13, 15] }, { name: 'News and magazines', values: [22, 20, 17, 18, 21] }] },
  { id: 'l2', type: 'line', title: 'Share of electricity generated from three sources in Country X, 1990-2030 (2030 projected)', unit: '%',
    labels: ['1990', '2000', '2010', '2020', '2030'],
    series: [{ name: 'Coal', values: [62, 58, 47, 31, 14] }, { name: 'Gas', values: [18, 24, 30, 33, 28] }, { name: 'Wind and solar', values: [1, 2, 9, 24, 49] }] },
  { id: 'l3', type: 'line', title: 'Visitors to a coastal town each month, 2019 and 2023', unit: 'thousand visitors',
    labels: ['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Nov'],
    series: [{ name: '2019', values: [12, 18, 35, 74, 41, 15] }, { name: '2023', values: [21, 26, 39, 58, 47, 30] }] },
  { id: 'b1', type: 'bar', title: 'Weekly hours spent on four activities by students aged 16-18, by gender', unit: 'hours per week',
    labels: ['Homework', 'Sport', 'Part-time work', 'Social media'],
    series: [{ name: 'Female', values: [11, 4, 6, 14] }, { name: 'Male', values: [8, 7, 7, 10] }] },
  { id: 'b2', type: 'bar', title: 'Household waste recycled in five cities, 2012 and 2022', unit: '% of household waste',
    labels: ['Arnford', 'Belcastle', 'Corran', 'Dunmere', 'Elsby'],
    series: [{ name: '2012', values: [22, 35, 18, 41, 27] }, { name: '2022', values: [48, 39, 44, 52, 26] }] },
  { id: 'b3', type: 'bar', title: 'Ways employees travelled to work in one company, 2015 and 2024', unit: '% of employees',
    labels: ['Car', 'Bus', 'Train', 'Bicycle', 'Walk', 'Work from home'],
    series: [{ name: '2015', values: [54, 17, 12, 6, 9, 2] }, { name: '2024', values: [31, 12, 15, 11, 8, 23] }] },
  { id: 'p1', type: 'pie', title: 'How a university spent its annual budget, 2005 and 2025', unit: '%',
    labels: ['Staff salaries', 'Buildings', 'Research', 'Student services', 'Technology'],
    series: [{ name: '2005', values: [55, 20, 12, 8, 5] }, { name: '2025', values: [48, 11, 18, 9, 14] }] },
  { id: 'p2', type: 'pie', title: 'Main reasons visitors gave for travelling to an island, 2010 and 2024', unit: '%',
    labels: ['Beaches', 'Wildlife', 'Food', 'Visiting family', 'Business'],
    series: [{ name: '2010', values: [46, 12, 9, 21, 12] }, { name: '2024', values: [31, 27, 18, 15, 9] }] },
  { id: 't1', type: 'table', title: 'Water use per person per day in four countries, by purpose', unit: 'litres',
    labels: ['Drinking and cooking', 'Washing', 'Toilet', 'Garden', 'Total'],
    series: [{ name: 'Norland', values: [6, 58, 34, 22, 120] }, { name: 'Sudania', values: [5, 21, 12, 2, 40] }, { name: 'Eastmark', values: [7, 74, 41, 48, 170] }, { name: 'Verano', values: [6, 39, 27, 8, 80] }] },
  { id: 't2', type: 'table', title: 'Smartphone ownership by age group in one country, 2012, 2018 and 2024', unit: '% of age group',
    labels: ['2012', '2018', '2024'],
    series: [{ name: '16-24', values: [71, 94, 98] }, { name: '25-44', values: [58, 89, 96] }, { name: '45-64', values: [27, 66, 88] }, { name: '65+', values: [6, 31, 64] }] },
  { id: 'l4', type: 'line', title: 'Number of bicycles rented per day from a city bike scheme, 2018-2024', unit: 'rentals per day',
    labels: ['2018', '2019', '2020', '2021', '2022', '2023', '2024'],
    series: [{ name: 'Weekdays', values: [1200, 1450, 900, 1600, 2100, 2500, 2700] }, { name: 'Weekends', values: [2100, 2300, 2600, 2900, 2800, 3000, 3100] }] },
  { id: 'l5', type: 'line', title: 'Average house price as a multiple of average annual income in four regions, 1995-2025', unit: 'times annual income',
    labels: ['1995', '2000', '2005', '2010', '2015', '2020', '2025'],
    series: [{ name: 'Capital', values: [4.1, 5.6, 7.9, 8.4, 10.2, 11.8, 12.5] }, { name: 'North', values: [3.2, 3.4, 4.5, 4.3, 4.6, 5.2, 5.5] }, { name: 'Coast', values: [3.8, 4.4, 6.1, 5.7, 6.4, 7.9, 8.6] }, { name: 'Midlands', values: [3.0, 3.3, 4.8, 4.9, 5.1, 5.8, 6.4] }] },
  { id: 'b4', type: 'bar', title: 'Percentage of adults who exercise at least three times a week, by age group, 2014 and 2024', unit: '% of adults',
    labels: ['18-29', '30-44', '45-59', '60-74', '75+'],
    series: [{ name: '2014', values: [48, 37, 31, 28, 14] }, { name: '2024', values: [52, 35, 38, 41, 22] }] },
  { id: 'b5', type: 'bar', title: 'Sources of income for three museums, 2023', unit: 'million dollars',
    labels: ['Ticket sales', 'Government grants', 'Donations', 'Shop and cafe', 'Events'],
    series: [{ name: 'Science museum', values: [8.2, 5.1, 2.4, 3.6, 1.2] }, { name: 'Art gallery', values: [2.9, 6.8, 5.5, 1.9, 2.7] }, { name: 'History museum', values: [4.4, 4.0, 1.1, 2.2, 0.6] }] },
  { id: 'p3', type: 'pie', title: 'How a group of teenagers spent their weekly pocket money, 2024', unit: '%',
    labels: ['Snacks and drinks', 'Games and apps', 'Clothes', 'Transport', 'Savings'],
    series: [{ name: 'Spending', values: [34, 22, 18, 11, 15] }] },
  { id: 't3', type: 'table', title: 'Energy use and carbon emissions of four types of transport, per passenger per 100 km', unit: 'mixed units',
    labels: ['Energy (kWh)', 'CO2 (kg)', 'Average speed (km/h)', 'Cost (dollars)'],
    series: [{ name: 'Car, one person', values: [55, 17, 60, 14] }, { name: 'Bus', values: [19, 6, 35, 5] }, { name: 'Electric train', values: [7, 2, 110, 9] }, { name: 'Short-haul flight', values: [48, 25, 450, 21] }] },
];

export const task2: Task2[] = [
  { id: 'e1', kind: 'Opinion', text: 'Some people believe that every adult should be required to learn basic first aid. To what extent do you agree or disagree?' },
  { id: 'e2', kind: 'Discussion', text: 'Some people think cities should ban private cars from their centres, while others believe this would harm local businesses. Discuss both views and give your own opinion.' },
  { id: 'e3', kind: 'Advantages and disadvantages', text: 'More and more students take courses online instead of attending classes in person. Do the advantages of this outweigh the disadvantages?' },
  { id: 'e4', kind: 'Problem and solution', text: 'In many countries, young people are leaving rural areas to live in large cities. What problems does this cause, and what can be done to solve them?' },
  { id: 'e5', kind: 'Two-part', text: 'Many people now buy clothes that they wear only a few times. Why is this happening? Is it a positive or negative development?' },
  { id: 'e6', kind: 'Opinion', text: 'Governments should spend more money on public libraries than on sports facilities. To what extent do you agree or disagree?' },
  { id: 'e7', kind: 'Discussion', text: 'Some people say that school should prepare children for working life, while others think its main purpose is to develop curiosity and character. Discuss both views and give your own opinion.' },
  { id: 'e8', kind: 'Advantages and disadvantages', text: 'Some companies now allow employees to work four days a week for the same pay. Do the advantages of this outweigh the disadvantages?' },
  { id: 'e9', kind: 'Problem and solution', text: 'Food waste is increasing in many wealthy countries. What are the causes of this problem, and what measures could reduce it?' },
  { id: 'e10', kind: 'Two-part', text: 'Fewer people today write letters or keep diaries by hand. Why is this? Does it matter?' },
  { id: 'e11', kind: 'Opinion', text: 'Space exploration is a waste of money that should be spent on problems on Earth. To what extent do you agree or disagree?' },
  { id: 'e12', kind: 'Discussion', text: 'Some believe that famous athletes deserve their high salaries, while others think the pay is unfair compared with that of nurses or teachers. Discuss both views and give your own opinion.' },
  { id: 'e13', kind: 'Advantages and disadvantages', text: 'In some countries, more young people are choosing to live with their parents into their thirties. Is this a positive or negative development?' },
  { id: 'e14', kind: 'Problem and solution', text: 'Many people find it hard to sleep well because of screens and long working hours. What problems does this cause, and how could they be addressed?' },
  { id: 'e15', kind: 'Opinion', text: 'Artificial intelligence will soon make learning foreign languages unnecessary. To what extent do you agree or disagree?' },
  { id: 'e16', kind: 'Two-part', text: 'Tourism brings money to many places, but it can also damage local culture and the environment. Why do some places still welcome mass tourism? What can be done to limit the damage?' },
  { id: 'e17', kind: 'Discussion', text: 'Some people think older buildings should be protected at all costs, while others believe cities need space for modern housing. Discuss both views and give your own opinion.' },
  { id: 'e18', kind: 'Opinion', text: 'Children under the age of twelve should not be allowed to own a smartphone. To what extent do you agree or disagree?' },
  { id: 'e19', kind: 'Advantages and disadvantages', text: 'Many supermarkets now use self-service checkouts instead of staff. Do the advantages of this outweigh the disadvantages?' },
  { id: 'e20', kind: 'Problem and solution', text: 'Some rivers and lakes near cities have become too polluted to swim in. Why has this happened, and what could governments and individuals do about it?' },
  { id: 'e21', kind: 'Opinion', text: 'Children should help with housework from an early age. To what extent do you agree or disagree?' },
  { id: 'e22', kind: 'Advantages and disadvantages', text: 'More people are choosing to shop online rather than in physical shops. Do the advantages of this outweigh the disadvantages?' },
  { id: 'e23', kind: 'Two-part', text: 'Many people spend a lot of money on their pets. Why do they do this? Is it a positive or negative development?' },
  { id: 'e24', kind: 'Opinion', text: 'Learning to cook should be a compulsory subject in secondary schools. To what extent do you agree or disagree?' },
  { id: 'e25', kind: 'Problem and solution', text: 'In many towns, small local shops are closing. What are the reasons for this, and what could be done to help them?' },
  { id: 'e26', kind: 'Discussion', text: 'Some people prefer to travel alone, while others prefer to travel in a group with a tour guide. Discuss both views and give your own opinion.' },
  { id: 'e27', kind: 'Opinion', text: 'Public transport should be free for everyone in large cities. To what extent do you agree or disagree?' },
  { id: 'e28', kind: 'Problem and solution', text: 'Many young graduates cannot find jobs that match their qualifications. What problems does this cause, and what solutions can you suggest?' },
  { id: 'e29', kind: 'Advantages and disadvantages', text: 'Some countries are raising the age at which people can retire. Do the advantages of this policy outweigh the disadvantages?' },
  { id: 'e30', kind: 'Two-part', text: 'Many people now get their news from social media rather than from newspapers or television. Why is this happening? What effects does it have on society?' },
  { id: 'e31', kind: 'Discussion', text: 'Some people think that the government should control what people eat by taxing unhealthy food, while others believe diet is a personal choice. Discuss both views and give your own opinion.' },
  { id: 'e32', kind: 'Opinion', text: 'Wealthy nations have a duty to accept refugees from countries affected by war or climate change. To what extent do you agree or disagree?' },
  { id: 'e33', kind: 'Advantages and disadvantages', text: 'Some cities are replacing parking spaces with cycle lanes and wider pavements. Is this a positive or negative development?' },
  { id: 'e34', kind: 'Problem and solution', text: 'Fewer people are voting in national elections in many democracies. Why is this, and what could be done to increase participation?' },
  { id: 'e35', kind: 'Discussion', text: 'Some argue that the success of a country should be measured by the happiness of its citizens rather than by economic growth. Discuss both views and give your own opinion.' },
  { id: 'e36', kind: 'Opinion', text: 'Scientific research should be directed by governments rather than by private companies. To what extent do you agree or disagree?' },
  { id: 'e37', kind: 'Two-part', text: 'In many societies, the gap between the richest and the poorest is widening. What are the causes of this, and how far can governments reduce it?' },
  { id: 'e38', kind: 'Opinion', text: 'Museums and art galleries should focus on local history and artists rather than on work from other countries. To what extent do you agree or disagree?' },
  { id: 'e39', kind: 'Discussion', text: 'Some believe that genetically modified crops are essential to feed a growing population, while others think the risks are too great. Discuss both views and give your own opinion.' },
  { id: 'e40', kind: 'Advantages and disadvantages', text: 'Companies increasingly use algorithms to screen job applicants before any person reads their application. Do the advantages of this outweigh the disadvantages?' },
];

/** Difficulty: 1 easy (familiar topics, simple data), 2 standard, 3 hard (abstract issues, dense data). */
export type Level = 1 | 2 | 3;
export const LEVEL: Record<string, Level> = {
  l1: 2, l2: 3, l3: 1, l4: 1, l5: 3, b1: 1, b2: 2, b3: 3, b4: 2, b5: 3, p1: 2, p2: 2, p3: 1, t1: 3, t2: 2, t3: 3,
  e1: 1, e2: 2, e3: 1, e4: 2, e5: 2, e6: 1, e7: 3, e8: 2, e9: 2, e10: 1, e11: 2, e12: 3, e13: 2, e14: 2, e15: 3, e16: 3, e17: 3, e18: 1, e19: 1, e20: 2,
  e21: 1, e22: 1, e23: 1, e24: 1, e25: 2, e26: 1, e27: 2, e28: 2, e29: 2, e30: 2, e31: 3, e32: 3, e33: 2, e34: 3, e35: 3, e36: 3, e37: 3, e38: 2, e39: 3, e40: 3,
};
export type Difficulty = 'auto' | 'easy' | 'standard' | 'hard';
/** Resolve the admin setting to a level; 'auto' follows the writer's band (under 6 easy, 7+ hard). */
export function levelFor(d: Difficulty | undefined, band: number | null | undefined): Level {
  if (d === 'easy') return 1; if (d === 'standard') return 2; if (d === 'hard') return 3;
  return band == null ? 2 : band < 6 ? 1 : band >= 7 ? 3 : 2;
}
/** Prompts at this level, falling back to the whole pool if a level is empty. */
export const poolFor = <T extends { id: string }>(pool: T[], lv: Level) => { const p = pool.filter(x => (LEVEL[x.id] ?? 2) === lv); return p.length ? p : pool; };

export const t1Prompt = (d: Task1) =>
  `The ${d.type === 'table' ? 'table' : d.type === 'pie' ? (d.series.length > 1 ? 'pie charts' : 'pie chart') : d.type === 'bar' ? 'bar chart' : 'graph'} below show${d.type === 'pie' && d.series.length > 1 ? '' : 's'} ${d.title.charAt(0).toLowerCase() + d.title.slice(1)}. ${T1_TAIL}`;
export const t2Prompt = (p: Task2) => `${p.text} ${T2_TAIL}`;
