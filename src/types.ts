export type Persona = 'school' | 'college' | 'graduate' | 'professional' | 'experienced' | 'changer' | 'freelancer' | 'returner'
export type ListKey =
  | 'experience' | 'education' | 'projects' | 'certifications' | 'internships' | 'achievements' | 'awards' | 'activities'
  | 'volunteer' | 'leadership' | 'publications' | 'research' | 'workshops' | 'memberships' | 'references'
export type SectionKey = 'summary' | 'skills' | 'languages' | 'hobbies' | ListKey
export type SkillGroup = 'technical' | 'programming' | 'frameworks' | 'databases' | 'tools' | 'soft' | 'spoken' | 'industry' | 'other'

/** One job, course, project and so on. Every field is text; bullet lists use one line per bullet. */
export type Item = { id: string } & Record<string, string>
export interface Basics {
  name: string; headline: string; email: string; phone: string; city: string; country: string
  linkedin: string; github: string; portfolio: string; website: string; photo: string
}
export interface ResumeData {
  basics: Basics
  summary: string
  skills: Record<SkillGroup, string[]>
  hobbies: string[]
  lists: Partial<Record<ListKey, Item[]>>
}

export type TemplateKey =
  | 'classic' | 'minimal' | 'corporate' | 'executive' | 'creative' | 'elegant' | 'contemporary' | 'designer'
  | 'starter' | 'graduate' | 'internship' | 'academic'
export type FontKey = 'source-sans-3' | 'libre-franklin' | 'ibm-plex-sans' | 'source-serif-4' | 'eb-garamond' | 'merriweather'
export type HeadingStyle = 'line' | 'plain' | 'bar' | 'fill' | 'centered'
export interface Design {
  template: TemplateKey
  font: FontKey
  accent: string
  /** Body text in points. */
  size: number
  line: number
  /** Page margin in millimetres. */
  margin: number
  /** Space between sections in pixels. */
  gap: number
  heading: HeadingStyle
  layout: 'single' | 'left' | 'right'
  paper: 'a4' | 'letter'
  photo: boolean
  /** Keeps each job or project on one page where it fits. */
  together: boolean
}

export interface Resume {
  id: string
  name: string
  persona: Persona
  createdAt: number
  updatedAt: number
  data: ResumeData
  /** Sections in printed order. Only these are asked about. */
  order: SectionKey[]
  hidden: SectionKey[]
  /** Sections that start on a new page. */
  breaks: SectionKey[]
  design: Design
  /** Set on copies made for one job. */
  job?: { title: string; text: string }
  step?: string
}
