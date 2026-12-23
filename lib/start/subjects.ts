import type { Suggestable } from "./suggest";

/** UK degree subjects, as universities write them, in alphabetical order. Only to suggest from: anything typed is taken. */
const list = [
  "Accounting and Finance", "Actuarial Science", "Adult Nursing", "Aerospace Engineering", "Agriculture", "American Studies",
  "Ancient History", "Animation", "Anthropology", "Archaeology", "Architecture", "Artificial Intelligence", "Astrophysics",
  "Banking and Finance", "Biochemistry", "Biological Sciences", "Biology", "Biomedical Engineering", "Biomedical Science",
  "Biotechnology", "Business Analytics", "Business and Management", "Business Management", "Chemical Engineering", "Chemistry",
  "Chinese", "Civil Engineering", "Classics", "Clinical Psychology", "Cognitive Science", "Computer Science", "Computing",
  "Construction Management", "Creative Writing", "Criminology", "Cyber Security", "Dance", "Data Science", "Dentistry",
  "Diagnostic Radiography", "Dietetics", "Digital Marketing", "Drama", "Early Childhood Studies", "Earth Sciences", "Ecology",
  "Economics", "Education", "Electrical and Electronic Engineering", "Energy Engineering", "Engineering", "English Language",
  "English Literature", "Environmental Science", "Events Management", "Fashion Design", "Fashion Marketing", "Film Studies",
  "Finance", "Fine Art", "Forensic Science", "French", "Games Design", "Genetics", "Geography", "Geology", "German",
  "Graphic Design", "Health and Social Care", "History", "History of Art", "Hospitality Management", "Human Resource Management",
  "Illustration", "Immunology", "Interior Design", "International Business", "International Development",
  "International Relations", "Italian", "Journalism", "Law", "Liberal Arts", "Linguistics", "Marine Biology", "Marketing",
  "Materials Science", "Mathematics", "Mechanical Engineering", "Media and Communications", "Medicine", "Mental Health Nursing",
  "Microbiology", "Midwifery", "Modern Languages", "Music", "Natural Sciences", "Neuroscience", "Nursing", "Nutrition",
  "Occupational Therapy", "Optometry", "Paramedic Science", "Pharmacology", "Pharmacy", "Philosophy",
  "Philosophy, Politics and Economics", "Photography", "Physics", "Physiotherapy", "Politics", "Primary Education",
  "Product Design", "Psychology", "Public Health", "Quantity Surveying", "Real Estate", "Robotics", "Social Work", "Sociology",
  "Software Engineering", "Spanish", "Speech and Language Therapy", "Sport and Exercise Science", "Statistics", "Theology",
  "Tourism Management", "Urban Planning", "Veterinary Medicine", "Zoology",
] as const;

export const SUBJECTS: Suggestable = {
  list,
  also: {
    "Artificial Intelligence": ["ai"],
    "Computer Science": ["cs", "comp sci"],
    "Electrical and Electronic Engineering": ["eee", "electronic"],
    "Business and Management": ["business studies"],
    "Human Resource Management": ["hr", "human resources"],
    "International Relations": ["ir"],
    Mathematics: ["maths"],
    "Media and Communications": ["media studies"],
    "Philosophy, Politics and Economics": ["ppe"],
    Physiotherapy: ["physio"],
    "Sport and Exercise Science": ["sports science"],
    "Theology": ["religious studies"],
  },
};
