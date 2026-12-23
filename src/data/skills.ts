import type { SkillGroup } from '../types'

/** Known skills, with other ways people write them. "~" marks everyday words that should not be re-spelled inside a sentence. */
const RAW: Record<Exclude<SkillGroup, 'spoken' | 'other'>, string> = {
  programming: 'JavaScript=js|TypeScript=ts|Python=python3|Java|C++=cpp|C#=csharp|~C|PHP|Ruby|~Go=golang|~Swift|Kotlin|~R|SQL|HTML=html5|CSS=css3|~Scratch|Dart|~Rust|MATLAB|Bash=shell scripting',
  frameworks: 'React=reactjs,react.js|Angular=angularjs|Vue=vuejs,vue.js|Next.js=nextjs|Node.js=nodejs,node js|~Express=expressjs,express.js|Django|~Flask|~Spring Boot=springboot|Laravel|Bootstrap|Tailwind CSS=tailwind|jQuery|React Native|Flutter|pandas|NumPy|scikit-learn=sklearn|TensorFlow|PyTorch|.NET=dotnet',
  databases: 'MySQL|PostgreSQL=postgres|MongoDB=mongo|SQLite|~Oracle|Redis|Firebase|Supabase|SQL Server=mssql|DynamoDB',
  tools: 'Git|GitHub|GitLab|Docker|Kubernetes=k8s|AWS=amazon web services|Azure|Google Cloud=gcp|Linux|Jira|Figma|Photoshop|Illustrator|InDesign|Canva|Premiere Pro|After Effects|Blender|~Excel=ms excel,microsoft excel|~MS Word=microsoft word|PowerPoint=ms powerpoint|Power BI=powerbi|Tableau|Google Analytics|Google Sheets|Tally=tally erp|SAP|QuickBooks|Salesforce|HubSpot|WordPress|Shopify|AutoCAD|SolidWorks|ANSYS|CATIA|Revit|SketchUp|Postman|VS Code|Terraform|Jenkins|GitHub Actions|Notion|Slack|SPSS|Arduino|Raspberry Pi',
  technical: '~Data analysis=data analytics|Machine learning=ml|~Deep learning|REST APIs=rest api,restful apis,restful api|GraphQL|~Web development|~App development=mobile development|~Testing=software testing,qa|Unit testing|CI/CD=continuous integration|~Cloud computing|~Cybersecurity=cyber security|~Networking|~Data structures|~Algorithms|System design|Agile|Scrum|UI design=user interface design|UX research=user research|Responsive design|~Graphic design|~Video editing|~Photography|SEO=search engine optimization,search engine optimisation|A/B testing|~Forecasting|~Data cleaning|Data visualization=data visualisation|~Statistics|Technical drawing|CNC|~Quality control',
  soft: 'Teamwork=team work,team player,collaboration|~Communication=communication skills|~Leadership|Problem solving=problem-solving|Time management|Public speaking|~Presenting=presentation skills|~Creativity|~Adaptability|Attention to detail=detail oriented,detail-oriented|~Organisation=organizational skills,organisational skills|Critical thinking|~Mentoring|~Negotiation|Customer service=customer support|Decision making|~Patience|Conflict resolution|~Teaching',
  industry: 'Digital marketing|Social media marketing=social media management,social media|Content writing=content creation|Copywriting|Market research|~Sales|Lead generation|~Accounting|Bookkeeping|GST|~Taxation|Financial analysis=financial modelling,financial modeling|~Budgeting|~Auditing|Payroll|~Recruitment=recruiting,talent acquisition|Human resources=hr|Project management|Product management|Stakeholder management|Supply chain=supply chain management|~Logistics|Inventory management|~Procurement|Event management=event planning|Business analysis|Risk management|~Compliance|Patient care|First aid|Lesson planning|~Research|CRM|Email marketing|Brand identity=branding',
}
export interface Skill { name: string; group: SkillGroup; aliases: string[]; common: boolean }
export const SKILLS: Skill[] = Object.entries(RAW).flatMap(([group, list]) => list.split('|').map((s) => {
  const [n, a] = s.replace('~', '').split('=')
  return { name: n, group: group as SkillGroup, aliases: a?.split(',') ?? [], common: s.startsWith('~') }
}))

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Word edges that also work for names such as C++, C# and .NET. */
export const wordPattern = (names: string[], flags = 'gi') => new RegExp(`(?<![\\w+#.])(?:${[...names].sort((a, b) => b.length - a.length).map(esc).join('|')})(?![\\w+#]|\\.\\w)`, flags)

const PATTERNS = SKILLS.map((s) => {
  // One-letter names and everyday words count only when written with their capital.
  const strict = ['C', 'R', 'Go', 'Swift', 'Rust', 'Scratch', 'Oracle', 'Flask', 'Express', 'Excel', 'Slack', 'Notion', 'Blender', 'Tally'].includes(s.name)
  return { s, test: strict ? wordPattern([s.name], '') : wordPattern([s.name, ...s.aliases], 'i'), alias: strict && s.aliases.length ? wordPattern(s.aliases, 'i') : null }
})
export const findSkills = (text: string): Skill[] => PATTERNS.filter((p) => p.test.test(text) || p.alias?.test(text)).map((p) => p.s)
export const canonical = (raw: string) => SKILLS.find((s) => [s.name, ...s.aliases].some((n) => n.toLowerCase() === raw.trim().toLowerCase()))

const BY_FIELD: [RegExp, string][] = [
  [/computer|software|information tech|\bit\b|bca|mca|web|developer|program/i, 'HTML,CSS,JavaScript,Python,Java,SQL,Git,GitHub,React,Problem solving,VS Code'],
  [/data|statistic|analy/i, 'SQL,Python,Excel,Power BI,Tableau,pandas,Statistics,Data visualization,Data cleaning'],
  [/mechanic|manufactur|automobile/i, 'AutoCAD,SolidWorks,ANSYS,Technical drawing,CNC,Quality control,Excel'],
  [/civil|architect/i, 'AutoCAD,Revit,SketchUp,Technical drawing,Project management,Excel'],
  [/electr/i, 'Arduino,MATLAB,Raspberry Pi,C,Python,Testing'],
  [/commerce|account|financ|b\.?com|ca\b/i, 'Tally,Excel,Accounting,GST,Bookkeeping,Taxation,Financial analysis,Attention to detail'],
  [/business|bba|mba|manage|market|sales/i, 'Excel,PowerPoint,Market research,Digital marketing,Sales,Presenting,Negotiation,Canva'],
  [/design|art|media|photo/i, 'Figma,Photoshop,Illustrator,Canva,Graphic design,Video editing,Creativity'],
  [/nurs|medic|health|pharm/i, 'Patient care,First aid,Communication,Attention to detail,Teamwork'],
  [/teach|education|b\.?ed/i, 'Teaching,Lesson planning,Public speaking,Patience,PowerPoint'],
  [/class|school|standard|grade/i, 'MS Word,PowerPoint,Canva,Scratch,Teamwork,Public speaking,Time management,Creativity'],
]
/** Ideas only. Nothing is added until the person taps it. */
export function suggestSkills(text: string, have: string[]): Skill[] {
  const names = new Set([...findSkills(text).map((s) => s.name), ...BY_FIELD.filter(([re]) => re.test(text)).flatMap(([, l]) => l.split(','))])
  if (names.size < 8) for (const n of ['Teamwork', 'Communication', 'Time management', 'Problem solving', 'Excel', 'PowerPoint', 'Public speaking']) names.add(n)
  const own = new Set(have.map((h) => (canonical(h)?.name ?? h).toLowerCase()))
  return SKILLS.filter((s) => names.has(s.name) && !own.has(s.name.toLowerCase()))
}
