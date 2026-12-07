// Shared by the game client and the server.
// Hostel names: replace the placeholder names below with the real hall names.
export const SCHOOL = { short: 'DU', name: 'Dominion University', place: 'City of Faith, KM 24 Ibadan–Lagos Expressway' };

export const FACULTIES = {
  FCAS: { n: 'Faculty of Computing & Applied Sciences', s: 'Computing & Applied Sciences' },
  FASMS: { n: 'Faculty of Arts, Social & Management Sciences', s: 'Arts, Social & Management Sciences' },
  FAHS: { n: 'Faculty of Allied Health Sciences', s: 'Allied Health Sciences' }
};

export const DEPTS = {
  CSC: { n: 'Computer Science', f: 'FCAS', c: ['Introduction to Computing', 'Programming in Python', 'Discrete Structures', 'Data Structures', 'Computer Architecture', 'Operating Systems', 'Database Systems', 'Software Engineering', 'Computer Networks', 'Algorithms', 'Artificial Intelligence', 'Compiler Construction', 'Machine Learning', 'Cloud Computing', 'Human-Computer Interaction', 'Research Methods'] },
  SEN: { n: 'Software Engineering', f: 'FCAS', c: ['Introduction to Software Engineering', 'Programming Fundamentals', 'Object-Oriented Programming', 'Requirements Engineering', 'Software Design and Architecture', 'Web Application Development', 'Software Testing', 'Mobile App Development', 'DevOps Practices', 'Software Project Management', 'Software Quality Assurance', 'Distributed Systems', 'Secure Software Development', 'Human-Computer Interaction', 'Software Maintenance', 'Research Methods'] },
  CYB: { n: 'Cyber Security', f: 'FCAS', c: ['Introduction to Cyber Security', 'Programming in Python', 'Networking Fundamentals', 'Cryptography', 'Operating System Security', 'Ethical Hacking', 'Digital Forensics', 'Network Security', 'Security Policy and Governance', 'Malware Analysis', 'Cloud Security', 'Incident Response', 'Penetration Testing', 'Cyber Law', 'Risk Management', 'Research Methods'] },
  MCB: { n: 'Microbiology', f: 'FCAS', c: ['General Biology', 'General Chemistry', 'Introductory Microbiology', 'Cell Biology', 'Bacteriology', 'Mycology', 'Virology', 'Immunology', 'Food Microbiology', 'Microbial Genetics', 'Industrial Microbiology', 'Environmental Microbiology', 'Medical Microbiology', 'Biostatistics', 'Microbial Physiology', 'Research Methods'] },
  BTG: { n: 'Biotechnology', f: 'FCAS', c: ['General Biology', 'General Chemistry', 'Introduction to Biotechnology', 'Cell Biology', 'Genetics', 'Molecular Biology', 'Plant Biotechnology', 'Bioinformatics', 'Fermentation Technology', 'Genetic Engineering', 'Bioprocess Engineering', 'Animal Biotechnology', 'Bioethics', 'Environmental Biotechnology', 'Biostatistics', 'Research Methods'] },
  BCH: { n: 'Biochemistry', f: 'FCAS', c: ['General Biology', 'General Chemistry', 'Introductory Biochemistry', 'Organic Chemistry', 'Enzymology', 'Metabolism', 'Molecular Biology', 'Nutritional Biochemistry', 'Clinical Biochemistry', 'Membrane Biochemistry', 'Toxicology', 'Pharmacological Biochemistry', 'Plant Biochemistry', 'Analytical Techniques', 'Biostatistics', 'Research Methods'] },
  ICH: { n: 'Industrial Chemistry', f: 'FCAS', c: ['General Chemistry', 'Physics for Chemists', 'Organic Chemistry', 'Inorganic Chemistry', 'Physical Chemistry', 'Analytical Chemistry', 'Chemical Process Industries', 'Polymer Chemistry', 'Petroleum Chemistry', 'Unit Operations', 'Environmental Chemistry', 'Quality Control', 'Corrosion Science', 'Industrial Safety', 'Chemical Plant Design', 'Research Methods'] },
  PHY: { n: 'Physics with Electronics', f: 'FCAS', c: ['General Physics', 'Calculus', 'Mechanics', 'Electricity and Magnetism', 'Basic Electronics', 'Digital Electronics', 'Waves and Optics', 'Quantum Physics', 'Solid State Physics', 'Microprocessors', 'Communication Electronics', 'Instrumentation', 'Thermal Physics', 'Renewable Energy Systems', 'Mathematical Physics', 'Research Methods'] },
  ACC: { n: 'Accounting', f: 'FASMS', c: ['Principles of Accounting', 'Business Mathematics', 'Financial Accounting', 'Cost Accounting', 'Business Law', 'Taxation', 'Management Accounting', 'Auditing and Assurance', 'Public Sector Accounting', 'Corporate Finance', 'Advanced Financial Reporting', 'Forensic Accounting', 'Accounting Theory', 'Financial Management', 'Accounting Information Systems', 'Research Methods'] },
  ECO: { n: 'Economics', f: 'FASMS', c: ['Principles of Economics', 'Mathematics for Economists', 'Introduction to Statistics', 'Microeconomics', 'Macroeconomics', 'Nigerian Economy', 'Economic History', 'Econometrics', 'Public Finance', 'Money and Banking', 'Development Economics', 'International Economics', 'Labour Economics', 'Economic Planning', 'Energy Economics', 'Research Methods'] },
  BUS: { n: 'Business Administration', f: 'FASMS', c: ['Introduction to Business', 'Principles of Management', 'Business Mathematics', 'Marketing', 'Organisational Behaviour', 'Business Law', 'Business Statistics', 'Human Resource Management', 'Entrepreneurship', 'Financial Management', 'Production Management', 'Strategic Management', 'Business Policy', 'International Business', 'Business Ethics', 'Research Methods'] },
  CSS: { n: 'Criminology & Security Studies', f: 'FASMS', c: ['Introduction to Criminology', 'Introduction to Sociology', 'Security Studies', 'Criminal Justice System', 'Victimology', 'Theories of Crime', 'Policing in Nigeria', 'Penology', 'Terrorism and Counter-terrorism', 'Cybercrime', 'Juvenile Delinquency', 'Intelligence Studies', 'Conflict Resolution', 'Forensic Science', 'Crime Statistics', 'Research Methods'] },
  MAC: { n: 'Mass Communication', f: 'FASMS', c: ['Introduction to Mass Communication', 'Writing for the Media', 'History of Nigerian Media', 'News Reporting', 'Broadcast Production', 'Photojournalism', 'Media Law and Ethics', 'Public Relations', 'Advertising', 'Film Studies', 'Feature Writing', 'Development Communication', 'Media Management', 'New Media', 'Data Journalism', 'Communication Research'] },
  IRP: { n: 'Industrial Relations & Personnel Management', f: 'FASMS', c: ['Introduction to Industrial Relations', 'Principles of Management', 'Labour Economics', 'Personnel Management', 'Labour Law', 'Collective Bargaining', 'Organisational Behaviour', 'Compensation Management', 'Trade Unionism', 'Occupational Health and Safety', 'Training and Development', 'Conflict Management', 'Comparative Industrial Relations', 'Performance Management', 'Employee Relations', 'Research Methods'] },
  ACT: { n: 'Actuarial Science', f: 'FASMS', c: ['Introduction to Actuarial Science', 'Calculus', 'Probability', 'Financial Mathematics', 'Statistics', 'Life Contingencies', 'Risk Theory', 'Insurance Principles', 'Survival Models', 'Pension Mathematics', 'Investment Analysis', 'Stochastic Processes', 'General Insurance', 'Actuarial Modelling', 'Econometrics', 'Research Methods'] },
  NSC: { n: 'Nursing Science', f: 'FAHS', c: ['Foundations of Nursing', 'Human Anatomy', 'Physiology', 'Biochemistry for Nurses', 'Medical-Surgical Nursing', 'Pharmacology', 'Community Health Nursing', 'Maternal and Child Health', 'Mental Health Nursing', 'Nutrition', 'Paediatric Nursing', 'Nursing Ethics', 'Nursing Research', 'Primary Health Care', 'Health Education', 'Nursing Management'] },
  MLS: { n: 'Medical Laboratory Science', f: 'FAHS', c: ['Human Anatomy', 'Physiology', 'Introduction to Medical Laboratory Science', 'Clinical Chemistry', 'Haematology', 'Medical Microbiology', 'Histopathology', 'Immunology', 'Blood Transfusion Science', 'Parasitology', 'Virology', 'Laboratory Management', 'Molecular Diagnostics', 'Cytology', 'Biostatistics', 'Research Methods'] },
  PUH: { n: 'Public Health', f: 'FAHS', c: ['Introduction to Public Health', 'Human Anatomy', 'Physiology', 'Epidemiology', 'Biostatistics', 'Environmental Health', 'Health Promotion', 'Nutrition', 'Health Policy', 'Reproductive Health', 'Occupational Health', 'Disease Control', 'Global Health', 'Health Economics', 'Health Management', 'Research Methods'] }
};

// Halls of residence
export const HALLS = [
  { id: 'RH', n: 'Rehoboth Hall', g: 'M' },
  { id: 'GH', n: 'Goodness Hall', g: 'M' },
  { id: 'FH', n: 'Faith Hall', g: 'F' },
  { id: 'BH', n: 'Bishop Hall', g: 'F' },
  { id: 'LH', n: 'Landmark Hall', g: 'F' },
  { id: 'VH', n: 'Victory Hall', g: 'F' }
];
// Rooms are written block letter + number, like A1, B4, D2.
export const ROOM_BLOCKS = ['A', 'B', 'C', 'D'];
export const ROOMS_PER_BLOCK = 10;
export const ROOMS = ROOM_BLOCKS.flatMap(b => Array.from({ length: ROOMS_PER_BLOCK }, (_, i) => b + (i + 1)));
export const ROOM_CAP = 4;

export const SKINS = ['#f1c7a3', '#d9a273', '#b57745', '#8a5530', '#5a361d'];
export const HAIR_M = ['Low cut', 'Afro', 'Waves', 'Dreads', 'Bald'];
export const HAIR_F = ['Braids', 'Afro puff', 'Bun', 'Long weave', 'Twists'];
export const TOPS = ['#2f6fde', '#d2552d', '#3f9b52', '#ef5d8c', '#7b4fd6', '#ffc22e', '#1d1a16', '#f4f1ea'];
export const LEVELS = [100, 200, 300, 400];

export function ageFrom(dob) {
  const d = new Date(dob + 'T12:00:00');
  if (isNaN(d)) return 0;
  const n = new Date();
  let a = n.getFullYear() - d.getFullYear();
  if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--;
  return a;
}
