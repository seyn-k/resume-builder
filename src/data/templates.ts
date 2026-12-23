import type { Design, FontKey, HeadingStyle, TemplateKey } from '../types'

export const FONTS: Record<FontKey, { label: string; css: string; word: string }> = {
  'source-sans-3': { label: 'Source Sans', css: "'Source Sans 3'", word: 'Calibri' },
  'libre-franklin': { label: 'Libre Franklin', css: "'Libre Franklin'", word: 'Arial' },
  'ibm-plex-sans': { label: 'IBM Plex Sans', css: "'IBM Plex Sans'", word: 'Segoe UI' },
  'source-serif-4': { label: 'Source Serif', css: "'Source Serif 4'", word: 'Cambria' },
  'eb-garamond': { label: 'EB Garamond', css: "'EB Garamond'", word: 'Garamond' },
  merriweather: { label: 'Merriweather', css: "'Merriweather'", word: 'Georgia' },
}
export const ACCENTS = ['#1f2937', '#1d4e89', '#0f6b5c', '#7a2e3a', '#5b4394', '#a4501b', '#3f5b33', '#0c5f7a']
export const HEADINGS: Record<HeadingStyle, string> = { line: 'Line below', plain: 'Plain', bar: 'Side bar', fill: 'Shaded', centered: 'Centred' }

export type Group = 'ats' | 'creative' | 'student'
export const GROUPS: Record<Group, string> = { ats: 'ATS-friendly', creative: 'Creative', student: 'Students and freshers' }

export interface Template {
  key: TemplateKey
  group: Group
  name: string
  note: string
  best: string
  header: 'center' | 'left' | 'band' | 'split' | 'tint' | 'rule' | 'ledger' | 'stripe'
  caps: boolean
  /** Small spaced capitals for section headings. */
  small?: boolean
  /** Where headings or dates sit: headings in a left margin, or dates in one. Ignored when there is a side column. */
  margin?: 'heads' | 'dates'
  /** Skills as small rounded labels instead of lines of text. */
  chips: boolean
  /** Whether screening software can read it from top to bottom without guessing. */
  simple: boolean
  design: Pick<Design, 'font' | 'accent' | 'size' | 'line' | 'margin' | 'gap' | 'heading' | 'layout' | 'photo'>
}
const look = (font: FontKey, accent: string, heading: HeadingStyle, more: Partial<Template['design']> = {}): Template['design'] => ({ font, accent, size: 10.5, line: 1.4, margin: 17, gap: 16, heading, layout: 'single', photo: false, ...more })

export const TEMPLATES: Record<TemplateKey, Template> = {
  classic: { key: 'classic', group: 'ats', name: 'Classic Professional', note: 'Centred name, clear lines, no surprises.', best: 'Banks, government and large companies', header: 'center', caps: true, chips: false, simple: true, design: look('source-serif-4', '#1f2937', 'line') },
  minimal: { key: 'minimal', group: 'ats', name: 'Modern Minimal', note: 'Light, open, with small spaced headings.', best: 'Technology and startup jobs', header: 'left', caps: false, small: true, chips: false, simple: true, design: look('source-sans-3', '#1d4e89', 'plain', { gap: 17, size: 10.5 }) },
  corporate: { key: 'corporate', group: 'ats', name: 'Corporate', note: 'Contact details across from your name.', best: 'Finance, operations and consulting', header: 'split', caps: true, chips: false, simple: true, design: look('libre-franklin', '#0c5f7a', 'line', { size: 9.5, gap: 13, margin: 15 }) },
  executive: { key: 'executive', group: 'ats', name: 'Clean Executive', note: 'Contact details framed by two fine lines.', best: 'Managers and senior roles', header: 'ledger', caps: false, chips: false, simple: true, design: look('eb-garamond', '#7a2e3a', 'line', { size: 11.5, line: 1.35, gap: 14, margin: 18 }) },
  creative: { key: 'creative', group: 'creative', name: 'Modern Creative', note: 'A bold band across the top.', best: 'Marketing, media and content', header: 'band', caps: false, chips: true, simple: false, design: look('ibm-plex-sans', '#5b4394', 'plain', { size: 10, photo: true }) },
  elegant: { key: 'elegant', group: 'creative', name: 'Elegant', note: 'Bookish letters and centred headings.', best: 'Writing, fashion and hospitality', header: 'center', caps: false, chips: false, simple: true, design: look('eb-garamond', '#a4501b', 'centered', { size: 11.5, line: 1.35, margin: 18, gap: 13 }) },
  contemporary: { key: 'contemporary', group: 'creative', name: 'Contemporary', note: 'Contact details and skills down the side.', best: 'Freelancers and small companies', header: 'left', caps: false, chips: true, simple: false, design: look('source-sans-3', '#0f6b5c', 'plain', { layout: 'left', size: 10.5, margin: 14, photo: true }) },
  designer: { key: 'designer', group: 'creative', name: 'Designer Portfolio', note: 'Large name, side column on the right.', best: 'Designers, photographers and architects', header: 'left', caps: false, chips: true, simple: false, design: look('libre-franklin', '#1f2937', 'bar', { layout: 'right', size: 9.5, margin: 15, photo: true }) },
  starter: { key: 'starter', group: 'student', name: 'Student Starter', note: 'Friendly and full, even with little to add.', best: 'School students and first resumes', header: 'tint', caps: false, chips: false, simple: true, design: look('source-sans-3', '#0f6b5c', 'fill', { size: 10.5, line: 1.35, margin: 15, gap: 13 }) },
  graduate: { key: 'graduate', group: 'student', name: 'Graduate', note: 'Dates down the left, like a timeline.', best: 'First full-time job', header: 'rule', caps: false, margin: 'dates', chips: false, simple: true, design: look('source-sans-3', '#7a2e3a', 'line', { size: 10, gap: 13, margin: 15 }) },
  internship: { key: 'internship', group: 'student', name: 'Internship Ready', note: 'Bold side bars that guide the eye.', best: 'Internships and campus drives', header: 'stripe', caps: false, chips: false, simple: true, design: look('ibm-plex-sans', '#1d4e89', 'bar', { size: 9.5, line: 1.35, margin: 15, gap: 13 }) },
  academic: { key: 'academic', group: 'student', name: 'Academic Focus', note: 'Section names sit in the left margin.', best: 'Research, scholarships and higher study', header: 'left', caps: false, margin: 'heads', chips: false, simple: true, design: look('merriweather', '#3f5b33', 'plain', { size: 9.5, line: 1.5 }) },
}
export const TEMPLATE_LIST = Object.values(TEMPLATES)

export const designFor = (key: TemplateKey, paper: Design['paper'] = 'a4'): Design => ({ template: key, paper, together: true, ...TEMPLATES[key].design })

/** Safe one-tap changes for people who do not want to touch the details. */
export const PRESETS: { key: string; label: string; note: string; set: Partial<Design> }[] = [
  { key: 'compact', label: 'Compact', note: 'Fits more on a page', set: { size: 9.5, line: 1.3, margin: 13, gap: 11 } },
  { key: 'balanced', label: 'Balanced', note: 'Good for most people', set: { size: 10.5, line: 1.4, margin: 17, gap: 16 } },
  { key: 'airy', label: 'Roomy', note: 'More white space', set: { size: 11.5, line: 1.5, margin: 21, gap: 21 } },
]
