import type { ListKey, Persona, SectionKey, SkillGroup } from '../types'

export interface Field {
  key: string
  label: string
  type?: 'text' | 'url' | 'date' | 'area' | 'bullets' | 'select' | 'check'
  example?: string
  hint?: string
  options?: string[]
  /** Takes the full row. */
  wide?: boolean
  /** Shown inside "More details". */
  extra?: boolean
}
export interface Section {
  key: SectionKey
  /** Heading printed on the resume. Standard words, so screening software recognises them. */
  title: string
  /** How we ask for it. */
  ask: string
  why: string
  help?: { q: string; a: string; sample: string }
  tips: string[]
}
export interface ListSection extends Section { key: ListKey; one: string; fields: Field[] }

const dates: Field[] = [{ key: 'start', label: 'Started', type: 'date' }, { key: 'end', label: 'Ended', type: 'date' }, { key: 'current', label: 'I still do this', type: 'check' }]
const bullets = (label: string, hint: string, example: string): Field => ({ key: 'bullets', label, type: 'bullets', hint, example, wide: true })
const link: Field = { key: 'url', label: 'Link', type: 'url', example: 'example.com/my-work', extra: true }

export const LISTS: Record<ListKey, ListSection> = {
  education: {
    key: 'education', title: 'Education', one: 'school or course', ask: 'Where have you studied?', why: 'Start with the most recent. If you are still studying, that counts too.',
    tips: ['Put your newest course first.', 'Add your marks only if you are proud of them.', 'Finished college? You can usually leave out school before 10th.'],
    fields: [
      { key: 'title', label: 'Class, degree or qualification', example: 'Class 10, or B.Sc.' }, { key: 'field', label: 'Subject or stream', example: 'Computer Science', hint: 'Leave empty if it does not apply.' },
      { key: 'org', label: 'School or college', example: 'Green Valley High School' }, { key: 'place', label: 'City', example: 'Chennai' },
      { key: 'level', label: 'Type of study', type: 'select', options: ['School', 'Higher secondary', 'Diploma', 'Undergraduate', 'Postgraduate', 'Other'], extra: true },
      { key: 'start', label: 'Started', type: 'date' }, { key: 'end', label: 'Finished, or will finish', type: 'date' },
      { key: 'grade', label: 'Marks or grade', example: '88%, or CGPA 8.4/10' },
      { key: 'coursework', label: 'Useful subjects you studied', example: 'Maths, Physics, Computer Science', wide: true, extra: true },
      bullets('Anything you did well there?', 'One per line. Prizes, ranks, roles.', 'Won first prize in the school science fair'),
    ],
  },
  experience: {
    key: 'experience', title: 'Work Experience', one: 'job', ask: 'Where have you worked?', why: 'Newest first. Part-time and family business work counts.',
    help: { q: 'What do I write about a job?', a: 'Say what you did and what changed because of it. Start each line with an action word.', sample: 'Answered customer calls and solved most problems on the first call.' },
    tips: ['Start each line with an action word such as Built, Led or Solved.', 'Add a real number if you have one: people, money, time or percent.', 'Three to five lines per job is enough.'],
    fields: [
      { key: 'title', label: 'Your job title', example: 'Sales Assistant' }, { key: 'org', label: 'Company', example: 'City Books' },
      { key: 'kind', label: 'Type of job', type: 'select', options: ['Full-time', 'Part-time', 'Contract', 'Freelance', 'Internship', 'Apprenticeship', 'Temporary'], extra: true }, { key: 'place', label: 'Place', example: 'Pune, or Remote', extra: true },
      ...dates, bullets('What did you do there?', 'Plain words are fine. One thing per line. We can help you polish it.', 'I worked on a website using React'),
    ],
  },
  internships: {
    key: 'internships', title: 'Internships', one: 'internship', ask: 'Any internships?', why: 'Short ones and unpaid ones count.', tips: ['Say what you worked on, not only that you attended.', 'Name the tools you used.'],
    fields: [{ key: 'title', label: 'Your role', example: 'Marketing Intern' }, { key: 'org', label: 'Company', example: 'Bright Media' }, { key: 'place', label: 'Place', example: 'Remote', extra: true }, ...dates, bullets('What did you do?', 'One thing per line.', 'I made posts for social media')],
  },
  projects: {
    key: 'projects', title: 'Projects', one: 'project', ask: 'What have you made?', why: 'School, college or personal projects. For beginners this is often the strongest part.',
    help: { q: 'What counts as a project?', a: 'Anything you made or organised: a website, a science model, a survey, an event, a video.', sample: 'Built a quiz app that gives instant scores, using HTML, CSS and JavaScript.' },
    tips: ['Say what it does, what you used, and which part was yours.', 'Add a link if people can see it.', 'Two or three good projects beat ten small ones.'],
    fields: [
      { key: 'title', label: 'Project name', example: 'Online Bookshop' }, { key: 'tech', label: 'What did you use?', example: 'HTML, CSS, JavaScript', hint: 'Tools, materials or methods.' },
      { key: 'start', label: 'Started', type: 'date', extra: true }, { key: 'end', label: 'Finished', type: 'date', extra: true },
      bullets('What is it, and what did you do?', 'Plain words are fine. One thing per line.', 'I made a shopping website using HTML CSS JavaScript'),
      { ...link, label: 'Project link', extra: false }, { key: 'repo', label: 'GitHub link', type: 'url', example: 'github.com/you/project', extra: true },
    ],
  },
  certifications: {
    key: 'certifications', title: 'Certifications', one: 'certificate', ask: 'Do you have any certificates?', why: 'Online courses with a certificate count.', tips: ['List the ones that fit the job first.', 'Add the link so people can check it.'],
    fields: [{ key: 'title', label: 'Certificate name', example: 'Google Data Analytics' }, { key: 'org', label: 'Given by', example: 'Coursera' }, { key: 'end', label: 'Date you got it', type: 'date' }, { key: 'expires', label: 'Valid until', type: 'date', extra: true }, { key: 'credential', label: 'Certificate number', example: 'ABC-12345', extra: true }, { ...link, label: 'Certificate link', extra: false }],
  },
  achievements: {
    key: 'achievements', title: 'Achievements', one: 'achievement', ask: 'What are you proud of?', why: 'Sports, exams, competitions, or a goal you reached.', tips: ['Say how many people took part, if you know.'],
    fields: [{ key: 'title', label: 'What did you achieve?', example: 'Second place, district chess tournament', wide: true }, { key: 'end', label: 'When?', type: 'date' }, bullets('Say more', 'Optional.', 'Played against 60 students')],
  },
  awards: {
    key: 'awards', title: 'Awards', one: 'award', ask: 'Have you won any awards?', why: 'School and college awards count.', tips: ['Say what the award was for.'],
    fields: [{ key: 'title', label: 'Award', example: 'Best Student Award' }, { key: 'org', label: 'Given by', example: 'Green Valley High School' }, { key: 'end', label: 'When?', type: 'date' }, bullets('What was it for?', 'Optional.', 'Given to one student each year')],
  },
  activities: {
    key: 'activities', title: 'Extracurricular Activities', one: 'activity', ask: 'What do you do outside class?', why: 'Clubs, sports, music, NCC, NSS, events.', tips: ['Say what your part was, not only the club name.'],
    fields: [{ key: 'title', label: 'Your role', example: 'Member, or Captain' }, { key: 'org', label: 'Club or team', example: 'School Football Team' }, ...dates, bullets('What did you do?', 'One thing per line.', 'I helped plan the annual sports day')],
  },
  volunteer: {
    key: 'volunteer', title: 'Volunteer Experience', one: 'volunteer role', ask: 'Have you helped as a volunteer?', why: 'It shows responsibility, even without a paid job.', tips: ['Say who you helped and how.'],
    fields: [{ key: 'title', label: 'Your role', example: 'Weekend Tutor' }, { key: 'org', label: 'Organisation', example: 'Helping Hands' }, { key: 'place', label: 'Place', extra: true }, ...dates, bullets('What did you do?', 'One thing per line.', 'I taught maths to younger students')],
  },
  leadership: {
    key: 'leadership', title: 'Leadership Experience', one: 'leadership role', ask: 'Have you led a team or group?', why: 'Class leader, event head or team lead all count.', tips: ['Say how many people you led.'],
    fields: [{ key: 'title', label: 'Your role', example: 'Class Representative' }, { key: 'org', label: 'Team or group', example: 'Computer Science Department' }, ...dates, bullets('What did you lead?', 'One thing per line.', 'I managed a team for the college fest')],
  },
  publications: {
    key: 'publications', title: 'Publications', one: 'publication', ask: 'Have you published anything?', why: 'Papers, articles or books.', tips: ['Use the full title as printed.'],
    fields: [{ key: 'title', label: 'Title', example: 'Saving Water in Small Farms', wide: true }, { key: 'org', label: 'Published in', example: 'Student Science Journal' }, { key: 'end', label: 'When?', type: 'date' }, { key: 'authors', label: 'Authors', example: 'You, and others', extra: true }, { ...link, extra: false }],
  },
  research: {
    key: 'research', title: 'Research', one: 'research work', ask: 'Have you done any research?', why: 'College research and lab work count.', tips: ['Say the question, the method and what you found.'],
    fields: [{ key: 'title', label: 'Topic', example: 'Air quality near schools' }, { key: 'org', label: 'Where', example: 'City Engineering College' }, ...dates, bullets('What did you do?', 'One thing per line.', 'I collected and studied samples from five places'), link],
  },
  workshops: {
    key: 'workshops', title: 'Workshops', one: 'workshop', ask: 'Any workshops or short training?', why: 'Only add the useful ones.', tips: ['Say what you learned to do.'],
    fields: [{ key: 'title', label: 'Workshop', example: 'Introduction to Robotics' }, { key: 'org', label: 'Given by', example: 'IIT Madras' }, { key: 'end', label: 'When?', type: 'date' }, bullets('What did you learn?', 'Optional.', 'Built a small line-following robot')],
  },
  memberships: {
    key: 'memberships', title: 'Professional Memberships', one: 'membership', ask: 'Do you belong to a professional group?', why: 'Only if it fits the job.', tips: ['Use the full name of the group.'],
    fields: [{ key: 'title', label: 'Group', example: 'IEEE' }, { key: 'role', label: 'Your role', example: 'Student member' }, ...dates],
  },
  references: {
    key: 'references', title: 'References', one: 'reference', ask: 'Who can speak for you?', why: 'Ask them first. Many jobs do not need this on the resume.', tips: ['Never add someone without asking them.', 'You can leave this out and share it later.'],
    fields: [{ key: 'title', label: 'Their name', example: 'Meera Nair' }, { key: 'role', label: 'Their job', example: 'Class Teacher' }, { key: 'org', label: 'Where they work', example: 'Green Valley High School' }, { key: 'contact', label: 'Email or phone', example: 'meera@example.com' }],
  },
}

const OTHER: Record<'summary' | 'skills' | 'languages' | 'hobbies', Section> = {
  summary: {
    key: 'summary', title: 'Professional Summary', ask: 'Now, a short introduction', why: 'Two or three sentences at the top. Not sure what to write? Answer four questions and we will draft it.',
    help: { q: 'What is a professional summary?', a: 'It is a tiny introduction. It says who you are, what you are good at and what you are looking for.', sample: 'Computer science student who enjoys building simple, useful websites. Comfortable with HTML, CSS and JavaScript. Looking for a summer internship in web development.' },
    tips: ['Keep it to two or three sentences.', 'Leave out words like "I", "me" and "my".', 'Change it a little for each job.'],
  },
  skills: {
    key: 'skills', title: 'Skills', ask: 'What are you good at?', why: 'Only add skills you could talk about in an interview.',
    help: { q: 'What is a soft skill?', a: 'It is about how you work with people, such as teamwork or explaining things clearly.', sample: 'Teamwork, Public speaking, Time management' },
    tips: ['Eight to fifteen skills is plenty.', 'Use the same words the job advert uses, if they are true for you.', 'Skip star ratings. Screening software cannot read them.'],
  },
  languages: { key: 'languages', title: 'Languages', ask: 'Which languages do you speak?', why: 'You can add your level, such as Tamil (native).', tips: ['Be honest about your level. It is easy to check.'] },
  hobbies: { key: 'hobbies', title: 'Interests', ask: 'What do you enjoy?', why: 'Optional. A few real interests make you easier to remember.', tips: ['"Long-distance cycling" says more than "sports".'] },
}

export const SECTIONS = { ...OTHER, ...LISTS } as Record<SectionKey, Section>
export const ALL_SECTIONS = Object.keys(SECTIONS) as SectionKey[]
export const isList = (k: SectionKey): k is ListKey => k in LISTS

export const SKILL_GROUPS: Record<SkillGroup, { label: string; plain: string }> = {
  technical: { label: 'Technical', plain: 'Technical skills' }, programming: { label: 'Programming', plain: 'Programming languages' }, frameworks: { label: 'Frameworks', plain: 'Frameworks and libraries' },
  databases: { label: 'Databases', plain: 'Databases' }, tools: { label: 'Tools', plain: 'Tools and software' }, soft: { label: 'Soft Skills', plain: 'People skills' },
  spoken: { label: 'Languages', plain: 'Languages you speak' }, industry: { label: 'Industry Knowledge', plain: 'Skills from your field' }, other: { label: 'Additional', plain: 'Other skills' },
}

export const PERSONAS: Record<Persona, { label: string; note: string; order: SectionKey[]; template: string }> = {
  school: { label: 'School student', note: 'Still at school, or just finished', order: ['summary', 'education', 'achievements', 'projects', 'activities', 'skills', 'languages', 'hobbies'], template: 'starter' },
  college: { label: 'College student', note: 'Studying for a degree or diploma', order: ['summary', 'education', 'projects', 'internships', 'skills', 'certifications', 'activities'], template: 'internship' },
  graduate: { label: 'Recent graduate', note: 'Finished studying, looking for a first job', order: ['summary', 'education', 'projects', 'internships', 'skills', 'certifications', 'activities', 'achievements'], template: 'graduate' },
  professional: { label: 'Working professional', note: 'A few years of work', order: ['summary', 'experience', 'projects', 'skills', 'education', 'certifications'], template: 'minimal' },
  experienced: { label: 'Experienced professional', note: 'Many years, or leading others', order: ['summary', 'experience', 'leadership', 'skills', 'education', 'certifications', 'awards'], template: 'executive' },
  changer: { label: 'Career changer', note: 'Moving to a new kind of work', order: ['summary', 'skills', 'projects', 'experience', 'certifications', 'education'], template: 'classic' },
  freelancer: { label: 'Freelancer', note: 'Working for your own clients', order: ['summary', 'skills', 'projects', 'experience', 'education', 'certifications'], template: 'contemporary' },
  returner: { label: 'Returning after a break', note: 'Coming back to work', order: ['summary', 'skills', 'experience', 'certifications', 'volunteer', 'education'], template: 'classic' },
}
