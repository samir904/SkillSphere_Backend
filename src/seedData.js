// Shared sample opportunities (used by seed.js and verify.js)
module.exports = {
  opportunities: [
    {
      title: "Frontend Engineering Intern",
      description:
        "Build React components and reusable UI libraries. Work with our design system team on a production web app. Strong JavaScript and CSS skills required.",
      type: "internship", organization: "Nova Labs",
      url: "https://example.com/jobs/frontend-intern",
      skills: ["React", "JavaScript", "CSS", "HTML"], domain: "Web Development",
      location: "Bangalore", remote: true, deadline: new Date("2026-09-30"),
      tags: ["frontend", "react", "internship"],
    },
    {
      title: "Machine Learning Research Fellowship",
      description:
        "Research project on large language models and retrieval augmented generation. Publish at a top venue. Python, PyTorch and NLP experience preferred.",
      type: "fellowship", organization: "Quant Institute",
      url: "https://example.com/fellowships/ml",
      skills: ["Python", "PyTorch", "NLP", "Machine Learning"], domain: "AI / ML",
      location: "Remote", remote: true, deadline: new Date("2026-10-15"),
      tags: ["research", "ml", "llm"],
    },
    {
      title: "Full Stack Developer (Entry Level)",
      description:
        "Join a fast-growing startup building SaaS tools. You will own features end-to-end with Node.js, Express and React. Great for new grads.",
      type: "job", organization: "ByteForge",
      url: "https://example.com/careers/fullstack",
      skills: ["Node.js", "Express", "React", "MongoDB"], domain: "Software Engineering",
      location: "Hyderabad", remote: false, deadline: new Date("2026-08-31"),
      tags: ["fullstack", "node", "react"],
    },
    {
      title: "Google Cloud Scholarship Program",
      description:
        "Fully funded cloud certification track for students. Learn GCP, Docker and Kubernetes with mentorship and a capstone project.",
      type: "scholarship", organization: "Cloud Foundation",
      url: "https://example.com/scholarships/gcp",
      skills: ["Cloud", "Docker", "Kubernetes"], domain: "Cloud / DevOps",
      location: "Remote", remote: true, deadline: new Date("2026-11-01"),
      tags: ["cloud", "devops", "scholarship"],
    },
    {
      title: "Global AI Hackathon 2026",
      description:
        "48-hour online hackathon. Build an AI-powered product with a team. Prizes, recruiter visibility and swag. Open to all skill levels.",
      type: "hackathon", organization: "HackWorld",
      url: "https://example.com/hackathons/ai-2026",
      skills: ["Python", "Machine Learning", "React"], domain: "AI / ML",
      location: "Remote", remote: true, deadline: new Date("2026-09-10"),
      tags: ["hackathon", "ai", "team"],
    },
    {
      title: "Data Science Capstone Course",
      description:
        "Hands-on course covering pandas, scikit-learn and data visualization. Build a portfolio project with real datasets and get code review.",
      type: "course", organization: "DataAcademy",
      url: "https://example.com/courses/data-science",
      skills: ["Python", "pandas", "scikit-learn", "SQL"], domain: "Data Science",
      location: "Remote", remote: true, deadline: null,
      tags: ["data", "course", "python"],
    },
    {
      title: "Open Source Volunteer - Documentation",
      description:
        "Help improve docs for a popular open-source framework. Great way to learn the codebase and contribute to the community. Markdown and Git required.",
      type: "volunteer", organization: "OpenSource Collective",
      url: "https://example.com/volunteer/docs",
      skills: ["Git", "Markdown", "Technical Writing"], domain: "Open Source",
      location: "Remote", remote: true, deadline: null,
      tags: ["opensource", "docs", "volunteer"],
    },
    {
      title: "Backend Engineering Intern",
      description:
        "Design REST APIs and work on our microservices in Go and PostgreSQL. Learn observability, testing and CI/CD in a senior-mentored environment.",
      type: "internship", organization: "ScaleSystems",
      url: "https://example.com/internships/backend",
      skills: ["Go", "PostgreSQL", "Docker", "REST"], domain: "Software Engineering",
      location: "Pune", remote: false, deadline: new Date("2026-09-20"),
      tags: ["backend", "go", "internship"],
    },
  ],
};
