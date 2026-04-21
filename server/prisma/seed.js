const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Clear existing data
  await prisma.answer.deleteMany();
  await prisma.feedbackResponse.deleteMany();
  await prisma.feedbackSubmission.deleteMany();
  await prisma.question.deleteMany();
  await prisma.feedbackForm.deleteMany();
  await prisma.courseOutcome.deleteMany();
  await prisma.facultySubject.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.course.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash('password123', 12);

  // ====== USERS ======
  const admin = await prisma.user.create({
    data: { email: 'admin@university.edu', passwordHash, name: 'Dr. Admin', role: 'ADMIN' },
  });

  const faculty1 = await prisma.user.create({
    data: { email: 'prof.sharma@university.edu', passwordHash, name: 'Prof. Sharma', role: 'FACULTY' },
  });

  const faculty2 = await prisma.user.create({
    data: { email: 'prof.patel@university.edu', passwordHash, name: 'Prof. Patel', role: 'FACULTY' },
  });

  const students = [];
  for (let i = 1; i <= 10; i++) {
    const student = await prisma.user.create({
      data: {
        email: `student${i}@university.edu`,
        passwordHash,
        name: `Student ${i}`,
        role: 'STUDENT',
        registrationNumber: `REG2026${String(i).padStart(3, '0')}`,
      },
    });
    students.push(student);
  }

  console.log('✅ Users created');

  // ====== COURSES & SUBJECTS ======
  const csCourse = await prisma.course.create({
    data: { code: 'CS', name: 'Computer Science' },
  });

  const eceCourse = await prisma.course.create({
    data: { code: 'ECE', name: 'Electronics & Communication' },
  });

  const dsSubject = await prisma.subject.create({
    data: { code: 'CS301', name: 'Data Structures', semester: 3, courseId: csCourse.id },
  });

  const dbmsSubject = await prisma.subject.create({
    data: { code: 'CS401', name: 'Database Management Systems', semester: 4, courseId: csCourse.id },
  });

  const signalsSubject = await prisma.subject.create({
    data: { code: 'ECE302', name: 'Signals & Systems', semester: 3, courseId: eceCourse.id },
  });

  console.log('✅ Courses & Subjects created');

  // ====== FACULTY ASSIGNMENTS ======
  await prisma.facultySubject.create({ data: { facultyId: faculty1.id, subjectId: dsSubject.id } });
  await prisma.facultySubject.create({ data: { facultyId: faculty1.id, subjectId: dbmsSubject.id } });
  await prisma.facultySubject.create({ data: { facultyId: faculty2.id, subjectId: signalsSubject.id } });

  console.log('✅ Faculty assignments created');

  // ====== COURSE OUTCOMES ======
  const dsCOs = [];
  const dsCoData = [
    { code: 'CO1', description: 'Understand basic data structures like arrays, linked lists, and stacks' },
    { code: 'CO2', description: 'Implement tree and graph algorithms' },
    { code: 'CO3', description: 'Analyze time and space complexity of algorithms' },
    { code: 'CO4', description: 'Apply sorting and searching techniques effectively' },
  ];
  for (const co of dsCoData) {
    const outcome = await prisma.courseOutcome.create({
      data: { ...co, subjectId: dsSubject.id },
    });
    dsCOs.push(outcome);
  }

  const dbmsCOs = [];
  const dbmsCoData = [
    { code: 'CO1', description: 'Design and normalize relational database schemas' },
    { code: 'CO2', description: 'Write complex SQL queries' },
    { code: 'CO3', description: 'Understand transaction management and concurrency control' },
  ];
  for (const co of dbmsCoData) {
    const outcome = await prisma.courseOutcome.create({
      data: { ...co, subjectId: dbmsSubject.id },
    });
    dbmsCOs.push(outcome);
  }

  console.log('✅ Course Outcomes created');

  // ====== FEEDBACK FORM ======
  const dsForm = await prisma.feedbackForm.create({
    data: {
      title: 'Data Structures - Mid-Semester Feedback',
      description: 'Please provide your honest feedback on the Data Structures course.',
      subjectId: dsSubject.id,
      createdById: admin.id,
      isActive: true,
      questions: {
        create: [
          { text: 'The concepts of arrays and linked lists were explained clearly', questionOrder: 1, courseOutcomeId: dsCOs[0].id },
          { text: 'Practical demonstrations of stacks and queues were sufficient', questionOrder: 2, courseOutcomeId: dsCOs[0].id },
          { text: 'Tree traversal algorithms were taught with real-world examples', questionOrder: 3, courseOutcomeId: dsCOs[1].id },
          { text: 'Graph algorithms were well-illustrated with visuals', questionOrder: 4, courseOutcomeId: dsCOs[1].id },
          { text: 'Complexity analysis concepts were easy to understand', questionOrder: 5, courseOutcomeId: dsCOs[2].id },
          { text: 'Big-O notation was explained with sufficient examples', questionOrder: 6, courseOutcomeId: dsCOs[2].id },
          { text: 'Sorting algorithms were compared effectively', questionOrder: 7, courseOutcomeId: dsCOs[3].id },
          { text: 'Searching techniques were demonstrated with hands-on exercises', questionOrder: 8, courseOutcomeId: dsCOs[3].id },
        ],
      },
    },
    include: { questions: true },
  });

  const dbmsForm = await prisma.feedbackForm.create({
    data: {
      title: 'DBMS - End Semester Feedback',
      description: 'Share your feedback on the DBMS course and teaching.',
      subjectId: dbmsSubject.id,
      createdById: admin.id,
      isActive: true,
      questions: {
        create: [
          { text: 'ER diagram concepts were taught clearly', questionOrder: 1, courseOutcomeId: dbmsCOs[0].id },
          { text: 'Normalization forms were explained logically', questionOrder: 2, courseOutcomeId: dbmsCOs[0].id },
          { text: 'SQL query writing sessions were practical and useful', questionOrder: 3, courseOutcomeId: dbmsCOs[1].id },
          { text: 'Joins and subqueries were demonstrated with examples', questionOrder: 4, courseOutcomeId: dbmsCOs[1].id },
          { text: 'Transaction concepts (ACID) were made understandable', questionOrder: 5, courseOutcomeId: dbmsCOs[2].id },
          { text: 'Concurrency control mechanisms were well-explained', questionOrder: 6, courseOutcomeId: dbmsCOs[2].id },
        ],
      },
    },
    include: { questions: true },
  });

  console.log('✅ Feedback Forms created');

  // ====== SAMPLE RESPONSES ======
  // Generate random feedback from first 7 students for DS form
  for (let i = 0; i < 7; i++) {
    const student = students[i];

    await prisma.feedbackSubmission.create({
      data: { studentId: student.id, feedbackFormId: dsForm.id },
    });

    await prisma.feedbackResponse.create({
      data: {
        feedbackFormId: dsForm.id,
        // studentId omitted for anonymity
        answers: {
          create: dsForm.questions.map(q => ({
            questionId: q.id,
            rating: Math.floor(Math.random() * 3) + 3, // 3-5 range
            comment: Math.random() > 0.7 ? 'Good coverage of this topic.' : null,
          })),
        },
      },
    });
  }

  // Generate for DBMS form
  for (let i = 0; i < 5; i++) {
    const student = students[i];

    await prisma.feedbackSubmission.create({
      data: { studentId: student.id, feedbackFormId: dbmsForm.id },
    });

    await prisma.feedbackResponse.create({
      data: {
        feedbackFormId: dbmsForm.id,
        answers: {
          create: dbmsForm.questions.map(q => ({
            questionId: q.id,
            rating: Math.floor(Math.random() * 5) + 1, // 1-5 range
            comment: Math.random() > 0.8 ? 'Needs more practical sessions.' : null,
          })),
        },
      },
    });
  }

  console.log('✅ Sample feedback responses created');
  console.log('');
  console.log('🎉 Seed complete!');
  console.log('');
  console.log('Login Credentials (password: password123):');
  console.log('  Admin:   admin@university.edu');
  console.log('  Faculty: prof.sharma@university.edu');
  console.log('  Faculty: prof.patel@university.edu');
  console.log('  Student: student1@university.edu (REG2026001)');
}

main()
  .catch(e => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
