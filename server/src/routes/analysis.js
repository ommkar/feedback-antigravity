const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// GET /api/analysis/form/:formId - Full analysis for a feedback form
router.get('/form/:formId', authenticate, authorize('ADMIN', 'FACULTY'), async (req, res) => {
  try {
    const formId = parseInt(req.params.formId);

    const form = await prisma.feedbackForm.findUnique({
      where: { id: formId },
      include: {
        subject: { include: { course: true, courseOutcomes: true } },
        questions: { include: { courseOutcome: true, answers: true }, orderBy: { questionOrder: 'asc' } },
        _count: { select: { responses: true } },
      },
    });

    if (!form) return res.status(404).json({ error: 'Form not found.' });

    // If faculty, verify they are assigned to this subject
    if (req.user.role === 'FACULTY') {
      const assignment = await prisma.facultySubject.findFirst({
        where: { facultyId: req.user.id, subjectId: form.subjectId },
      });
      if (!assignment) {
        return res.status(403).json({ error: 'You are not assigned to this subject.' });
      }
    }

    const totalResponses = form._count.responses;

    // Per-question analysis
    const questionAnalysis = form.questions.map(q => {
      const ratings = q.answers.map(a => a.rating);
      const total = ratings.length;
      const avg = total > 0 ? ratings.reduce((s, r) => s + r, 0) / total : 0;
      const percentage = (avg / 5) * 100;

      // Rating distribution
      const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      ratings.forEach(r => { distribution[r]++; });

      const comments = q.answers.filter(a => a.comment).map(a => a.comment);

      return {
        questionId: q.id,
        questionText: q.text,
        questionOrder: q.questionOrder,
        courseOutcome: q.courseOutcome,
        totalAnswers: total,
        averageRating: Math.round(avg * 100) / 100,
        percentageScore: Math.round(percentage * 100) / 100,
        distribution,
        comments,
      };
    });

    // CO attainment calculation
    const coMap = {};
    questionAnalysis.forEach(qa => {
      const coId = qa.courseOutcome.id;
      if (!coMap[coId]) {
        coMap[coId] = {
          id: coId,
          code: qa.courseOutcome.code,
          description: qa.courseOutcome.description,
          ratings: [],
          questions: [],
        };
      }
      coMap[coId].ratings.push(qa.averageRating);
      coMap[coId].questions.push({
        questionId: qa.questionId,
        questionText: qa.questionText,
        averageRating: qa.averageRating,
        percentageScore: qa.percentageScore,
      });
    });

    const coAttainment = Object.values(coMap).map(co => {
      const avg = co.ratings.reduce((s, r) => s + r, 0) / co.ratings.length;
      const percentage = (avg / 5) * 100;
      return {
        id: co.id,
        code: co.code,
        description: co.description,
        averageRating: Math.round(avg * 100) / 100,
        percentageScore: Math.round(percentage * 100) / 100,
        attained: percentage >= 75,
        threshold: 75,
        questions: co.questions,
      };
    });

    // Suggestions for low-scoring areas
    const suggestions = [];
    questionAnalysis.forEach(qa => {
      if (qa.averageRating < 3) {
        suggestions.push({
          questionText: qa.questionText,
          averageRating: qa.averageRating,
          courseOutcome: qa.courseOutcome.code,
          suggestion: `Consider improving teaching methods related to "${qa.questionText}" (CO: ${qa.courseOutcome.code}). Current average is ${qa.averageRating}/5.`,
        });
      }
    });

    coAttainment.forEach(co => {
      if (!co.attained) {
        suggestions.push({
          area: co.code,
          percentageScore: co.percentageScore,
          suggestion: `${co.code} (${co.description}) is below the ${co.threshold}% attainment threshold at ${co.percentageScore}%. Focus on strengthening related topics.`,
        });
      }
    });

    res.json({
      formId: form.id,
      formTitle: form.title,
      subject: { id: form.subject.id, name: form.subject.name, code: form.subject.code },
      course: { id: form.subject.course.id, name: form.subject.course.name },
      totalResponses,
      questionAnalysis,
      coAttainment,
      suggestions,
      overallAverage: questionAnalysis.length > 0
        ? Math.round((questionAnalysis.reduce((s, q) => s + q.averageRating, 0) / questionAnalysis.length) * 100) / 100
        : 0,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to generate analysis.' });
  }
});

// GET /api/analysis/dashboard - Admin dashboard overview
router.get('/dashboard', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const totalStudents = await prisma.user.count({ where: { role: 'STUDENT' } });
    const totalFaculty = await prisma.user.count({ where: { role: 'FACULTY' } });
    const totalCourses = await prisma.course.count();
    const totalSubjects = await prisma.subject.count();
    const totalForms = await prisma.feedbackForm.count();
    const activeForms = await prisma.feedbackForm.count({ where: { isActive: true } });
    const totalResponses = await prisma.feedbackResponse.count();

    // Recent forms with response counts
    const recentForms = await prisma.feedbackForm.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        subject: { include: { course: true } },
        _count: { select: { responses: true } },
      },
    });

    res.json({
      stats: {
        totalStudents,
        totalFaculty,
        totalCourses,
        totalSubjects,
        totalForms,
        activeForms,
        totalResponses,
      },
      recentForms,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch dashboard data.' });
  }
});

// GET /api/analysis/faculty-dashboard - Faculty dashboard
router.get('/faculty-dashboard', authenticate, authorize('FACULTY'), async (req, res) => {
  try {
    const assignments = await prisma.facultySubject.findMany({
      where: { facultyId: req.user.id },
      include: {
        subject: {
          include: {
            course: true,
            courseOutcomes: true,
            feedbackForms: {
              include: { _count: { select: { responses: true } } },
            },
          },
        },
      },
    });

    res.json({
      subjects: assignments.map(a => ({
        ...a.subject,
        totalForms: a.subject.feedbackForms.length,
        totalResponses: a.subject.feedbackForms.reduce((s, f) => s + f._count.responses, 0),
      })),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch faculty dashboard.' });
  }
});

module.exports = router;
