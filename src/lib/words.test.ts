import { describe, expect, it } from 'vitest'
import { EXAMPLES, exampleResume } from '../data/examples'
import { findSkills, suggestSkills } from '../data/skills'
import { checkResume, completeness, matchJob } from './check'
import { newItem, newResume } from './make'
import { parseResume, toDate } from './parse'
import { honest, introductions, rewrite, weaknesses } from './writer'

describe('writing help', () => {
  it('turns plain words into a professional point', () => {
    const [a, ...more] = rewrite('i made a shopping website using HTML CSS JavaScript', 'alternatives')
    expect(a).toBe('Created a shopping website using HTML, CSS and JavaScript')
    expect(more).toContain('Built a shopping website using HTML, CSS and JavaScript')
  })
  it('does not claim more than was said', () => expect(rewrite('I worked on a website using react', 'professional')[0]).toBe('Contributed to a website using React'))
  it('cuts filler', () => expect(rewrite('I really helped to plan a lot of events in order to raise money', 'concise')[0]).toBe('Helped to plan many events to raise money'))
  it('never adds a number, in any mode', () => {
    const inputs = ['I made an app', 'was responsible for billing', 'taught maths to younger students', 'fixed 3 bugs']
    for (const i of inputs) for (const m of ['improve', 'professional', 'concise', 'alternatives'] as const) expect(honest(i, rewrite(i, m))).toEqual(rewrite(i, m))
  })
  it('spots weak points and leaves strong ones alone', () => {
    expect(weaknesses('I was responsible for sales')).toEqual(expect.arrayContaining(['person', 'vague']))
    expect(weaknesses('Website')).toContain('short')
    expect(weaknesses('Built a web application where students post lost items')).toEqual([])
  })
  it('drops outside suggestions with made-up numbers', () => expect(honest('Improved sales in 2 shops', ['Raised sales by 40%', 'Improved sales in 2 shops', 'Improved shop sales'])).toEqual(['Improved sales in 2 shops', 'Improved shop sales']))
  it('drafts an introduction from the answers only', () => {
    const a = { is: "I'm studying computer science", strengths: 'python, teamwork', interest: 'building apps', goal: 'summer internship' }
    const all = (['plain', 'warm', 'confident'] as const).flatMap((t) => [true, false].flatMap((l) => introductions(a, 'college', l, t)))
    expect(introductions({ ...a, goal: 'A summer internship' }, 'college', true, 'plain')[0]).toMatch(/Looking for a summer internship\.$/)
    expect(introductions(a, 'college', true, 'plain')[0]).toBe('Computer science student with an interest in building apps. Good at Python and teamwork. Looking for a summer internship.')
    for (const s of all) expect(s).toMatch(/^[A-Z].*\.$/)
    expect(introductions({ is: '10th standard', strengths: '', interest: '', goal: '' }, 'school', true, 'plain')[0]).toBe('10th standard student.')
  })
})

describe('skills', () => {
  it('reads tricky names', () => {
    const names = (t: string) => findSkills(t).map((s) => s.name)
    expect(names('C++, C# and Node.js on AWS')).toEqual(expect.arrayContaining(['C++', 'C#', 'Node.js', 'AWS']))
    expect(names('C++ only')).not.toContain('C')
    expect(names('We go to express gratitude and excel')).toEqual([])
    expect(names('JavaScript')).not.toContain('Java')
  })
  it('suggests without repeating what is there', () => expect(suggestSkills('computer science', ['python']).map((s) => s.name)).not.toContain('Python'))
})

describe('resume check', () => {
  it('scores a full resume well above an empty one', () => {
    const empty = checkResume(newResume('school'), 1)
    expect(empty.score).toBeLessThan(35)
    for (const e of EXAMPLES) expect(checkResume(exampleResume(e.key), 1).score, e.key).toBeGreaterThan(75)
  })
  it('names the problem and where to fix it', () => {
    const r = exampleResume('cs')
    r.data.basics.email = 'nope'
    r.data.lists.projects = [newItem({ title: 'Quiz App' })]
    const f = checkResume(r, 3).findings
    expect(f.find((x) => x.id === 'email')).toMatchObject({ level: 'fix', go: 'basics' })
    expect(f.find((x) => x.id === 'thin')!.title).toContain('Quiz App')
    expect(f.find((x) => x.id === 'length')!.level).toBe('fix')
  })
  it('never needs work experience from a school student', () => expect(JSON.stringify(checkResume(newResume('school'), 1))).not.toMatch(/work experience|your jobs/i))
  it('measures how complete it is', () => { expect(completeness(newResume('college')).percent).toBe(0); expect(completeness(exampleResume('cs')).percent).toBe(100) })
})

describe('job match', () => {
  const job = 'We need a React developer with Node.js, PostgreSQL and Docker. You will build web applications and review applications with designers. Kubernetes is a plus. Applications built with care matter to us.'
  it('separates what you have from what you lack', () => {
    const r = exampleResume('cs'), before = JSON.stringify(r), m = matchJob(r, job)
    expect(m.have.map((s) => s.name)).toEqual(expect.arrayContaining(['React', 'Node.js', 'PostgreSQL']))
    expect(m.missing.map((s) => s.name)).toEqual(expect.arrayContaining(['Docker', 'Kubernetes']))
    expect(m.relevant[0].title).toContain('Campus Lost and Found')
    expect(m.percent).toBeGreaterThan(40)
    expect(m.percent).toBeLessThan(90)
    expect(JSON.stringify(r)).toBe(before)
  })
  it('copes with an empty advert', () => expect(matchJob(exampleResume('cs'), '')).toMatchObject({ percent: 0, enough: false }))
})

describe('reading an old resume', () => {
  const text = `PRIYA SHARMA
Web Developer
priya@mail.com | +91 98765 43210 | Pune, India | linkedin.com/in/priya | github.com/priya
SUMMARY
Developer who likes tidy code.
WORK EXPERIENCE
Junior Developer  Jun 2023 – Present
Acme Labs · Pune
• Built a booking page in React that lets guests
choose a room
• Fixed bugs
Intern  2022 – 2023
Beta Corp
• Wrote tests
EDUCATION
B.Sc. in Physics  2019 – 2022
City College · Pune
CGPA: 8.4/10
SKILLS
Programming: JavaScript, Python
Tools: Git, Figma
CERTIFICATIONS
Cloud Basics  Mar 2024
Coursera`
  const { data, order } = parseResume(text.split('\n').map((t) => ({ text: t })))
  it('finds the person', () => expect(data.basics).toMatchObject({ name: 'Priya Sharma', headline: 'Web Developer', email: 'priya@mail.com', phone: '+91 98765 43210', city: 'Pune', country: 'India', linkedin: 'linkedin.com/in/priya', github: 'github.com/priya' }))
  it('finds jobs, with wrapped lines joined', () => {
    expect(data.lists.experience).toHaveLength(2)
    expect(data.lists.experience![0]).toMatchObject({ title: 'Junior Developer', org: 'Acme Labs', place: 'Pune', start: '2023-06', current: 'yes', bullets: 'Built a booking page in React that lets guests choose a room\nFixed bugs' })
    expect(data.lists.experience![1]).toMatchObject({ title: 'Intern', org: 'Beta Corp', start: '2022', end: '2023' })
  })
  it('finds education, skills and certificates', () => {
    expect(data.lists.education![0]).toMatchObject({ title: 'B.Sc.', field: 'Physics', org: 'City College', grade: 'CGPA: 8.4/10' })
    expect(data.skills.programming).toEqual(['JavaScript', 'Python'])
    expect(data.skills.tools).toEqual(['Git', 'Figma'])
    expect(data.lists.certifications![0]).toMatchObject({ title: 'Cloud Basics', org: 'Coursera', end: '2024-03' })
    expect(order).toEqual(['summary', 'experience', 'education', 'skills', 'certifications'])
  })
  it('reads dates', () => expect(['June 2024', '06/2024', '2024', 'soon'].map(toDate)).toEqual(['2024-06', '2024-06', '2024', '']))
  it('does not fall over on nonsense', () => expect(parseResume([{ text: '%%%' }]).found).toBe(0))
})
