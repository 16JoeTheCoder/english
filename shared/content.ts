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
];

export const t1Prompt = (d: Task1) =>
  `The ${d.type === 'table' ? 'table' : d.type === 'pie' ? 'pie charts' : d.type === 'bar' ? 'bar chart' : 'graph'} below show${d.type === 'pie' ? '' : 's'} ${d.title.charAt(0).toLowerCase() + d.title.slice(1)}. ${T1_TAIL}`;
export const t2Prompt = (p: Task2) => `${p.text} ${T2_TAIL}`;
