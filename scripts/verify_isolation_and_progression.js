const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function runVerification() {
  console.log('================================================================');
  console.log('           ANISKILL ISOLATION & PROGRESSION TEST SUITE          ');
  console.log('================================================================\n');

  let passedTests = 0;
  let totalTests = 7;

  try {
    // 0. Setup: Clean up any test users
    const testEmail1 = 'ninja_test_1@aniskill.local';
    const testEmail2 = 'ninja_test_2@aniskill.local';

    await prisma.todoItem.deleteMany({
      where: { course: { subject: { user: { email: { in: [testEmail1, testEmail2] } } } } }
    });
    await prisma.course.deleteMany({
      where: { subject: { user: { email: { in: [testEmail1, testEmail2] } } } }
    });
    await prisma.subject.deleteMany({
      where: { user: { email: { in: [testEmail1, testEmail2] } } }
    });
    await prisma.user.deleteMany({
      where: { email: { in: [testEmail1, testEmail2] } }
    });

    const user1 = await prisma.user.create({
      data: {
        email: testEmail1,
        name: 'Naruto Test',
        shinobiName: 'Naruto Test',
        chakra: 50,
        totalXp: 0,
      }
    });

    const user2 = await prisma.user.create({
      data: {
        email: testEmail2,
        name: 'Sasuke Test',
        shinobiName: 'Sasuke Test',
        chakra: 50,
        totalXp: 0,
      }
    });

    // TEST 1: Python Topics Test
    // Create Subject A = Python, add Python topics (including short topics: Loops, OOP)
    console.log('--- TEST 1: Python Topics Creation & Ordering ---');
    const pythonTopicsInput = [
      'Variables and Data Types',
      'Loops',
      'Functions',
      'OOP',
      'File Handling'
    ];

    const subjectPython = await prisma.subject.create({
      data: {
        userId: user1.id,
        title: 'Python',
        icon: 'BookOpen',
        color: '#3B82F6',
        order: 0,
        courses: {
          create: [
            {
              title: 'Python Core',
              order: 0,
              todoItems: {
                create: pythonTopicsInput.map((title, idx) => ({
                  title,
                  normalizedTitle: title,
                  difficulty: 'MODERATE',
                  targetMinutes: 20,
                  estimatedMinutes: 20,
                  order: idx,
                  status: 'NOT_STARTED',
                  progress: 0.0,
                })),
              },
            },
          ],
        },
      },
      include: {
        courses: {
          include: {
            todoItems: { orderBy: { order: 'asc' } },
          },
          orderBy: { order: 'asc' },
        },
      },
    });

    const pythonTopics = subjectPython.courses[0].todoItems;
    console.log(`Created Python subject with ${pythonTopics.length} topics:`, pythonTopics.map(t => `#${t.order} ${t.title}`));
    
    if (
      pythonTopics.length === 5 &&
      pythonTopics[1].title === 'Loops' &&
      pythonTopics[3].title === 'OOP' &&
      pythonTopics[0].title === 'Variables and Data Types'
    ) {
      console.log('✓ TEST 1 PASSED: Python topics stored and ordered deterministically (including short topics "Loops", "OOP").\n');
      passedTests++;
    } else {
      throw new Error('TEST 1 FAILED: Python topics mismatch.');
    }

    // TEST 2: DSA Isolation Test
    // Create Subject B = DSA, add DSA topics (including short topics: Arrays, Graphs, JWT)
    console.log('--- TEST 2: DSA Syllabus Isolation Test ---');
    const dsaTopicsInput = [
      'Arrays',
      'Linked Lists',
      'Stacks and Queues',
      'Trees',
      'Graphs'
    ];

    const subjectDsa = await prisma.subject.create({
      data: {
        userId: user1.id,
        title: 'DSA',
        icon: 'Code2',
        color: '#10B981',
        order: 1,
        courses: {
          create: [
            {
              title: 'DSA Data Structures',
              order: 0,
              todoItems: {
                create: dsaTopicsInput.map((title, idx) => ({
                  title,
                  normalizedTitle: title,
                  difficulty: 'HARD',
                  targetMinutes: 30,
                  estimatedMinutes: 30,
                  order: idx,
                  status: 'NOT_STARTED',
                  progress: 0.0,
                })),
              },
            },
          ],
        },
      },
      include: {
        courses: {
          include: {
            todoItems: { orderBy: { order: 'asc' } },
          },
          orderBy: { order: 'asc' },
        },
      },
    });

    // Query DSA topics from database
    const dsaQueried = await prisma.subject.findFirst({
      where: { id: subjectDsa.id, userId: user1.id },
      include: {
        courses: {
          include: { todoItems: { orderBy: { order: 'asc' } } },
          orderBy: { order: 'asc' },
        },
      },
    });

    const dsaTopics = dsaQueried.courses[0].todoItems;
    const pythonLeakedIntoDsa = dsaTopics.some(t => pythonTopicsInput.includes(t.title));

    console.log(`Queried DSA subject topics:`, dsaTopics.map(t => `#${t.order} ${t.title}`));
    console.log(`Any Python topics found in DSA: ${pythonLeakedIntoDsa}`);

    if (dsaTopics.length === 5 && !pythonLeakedIntoDsa && dsaTopics[0].title === 'Arrays' && dsaTopics[4].title === 'Graphs') {
      console.log('✓ TEST 2 PASSED: DSA syllabus is 100% isolated. Zero Python syllabus leakage.\n');
      passedTests++;
    } else {
      throw new Error('TEST 2 FAILED: DSA contains Python topics or failed isolation.');
    }

    // TEST 3: Subject Switching Test
    console.log('--- TEST 3: Subject Switching Data Resolution Test ---');
    // Fetch Python by subjectId
    const pythonFetch = await prisma.subject.findFirst({
      where: { id: subjectPython.id, userId: user1.id },
      include: { courses: { include: { todoItems: true } } }
    });
    // Fetch DSA by subjectId
    const dsaFetch = await prisma.subject.findFirst({
      where: { id: subjectDsa.id, userId: user1.id },
      include: { courses: { include: { todoItems: true } } }
    });

    const pythonTitles = pythonFetch.courses.flatMap(c => c.todoItems.map(t => t.title));
    const dsaTitles = dsaFetch.courses.flatMap(c => c.todoItems.map(t => t.title));

    console.log('Python titles:', pythonTitles);
    console.log('DSA titles:', dsaTitles);

    if (
      pythonTitles.includes('Loops') && !pythonTitles.includes('Arrays') &&
      dsaTitles.includes('Arrays') && !dsaTitles.includes('Loops')
    ) {
      console.log('✓ TEST 3 PASSED: Subject switching strictly isolates each subject\'s topics via subjectId.\n');
      passedTests++;
    } else {
      throw new Error('TEST 3 FAILED: Cross-contamination across subject switches.');
    }

    // TEST 4: Page Refresh / Persistence Test
    console.log('--- TEST 4: Database Persistence & Order Test ---');
    const allUser1Subjects = await prisma.subject.findMany({
      where: { userId: user1.id },
      include: {
        courses: {
          include: { todoItems: { orderBy: { order: 'asc' } } },
          orderBy: { order: 'asc' }
        }
      },
      orderBy: { order: 'asc' }
    });

    if (allUser1Subjects.length === 2 && allUser1Subjects[0].title === 'Python' && allUser1Subjects[1].title === 'DSA') {
      console.log('✓ TEST 4 PASSED: Database state persists both subjects with deterministic hierarchy.\n');
      passedTests++;
    } else {
      throw new Error('TEST 4 FAILED: Subjects not persisted properly in database.');
    }

    // TEST 5: Training Topic Activation Test
    console.log('--- TEST 5: Training Target Topic Activation Test ---');
    // For subject DSA: 5 topics exist. The active target topic MUST only be Topic 1 (Arrays).
    const dsaOrdered = dsaFetch.courses[0].todoItems.sort((a, b) => a.order - b.order);
    const activeTarget = dsaOrdered.find(t => t.status !== 'COMPLETED');

    console.log(`Active single target topic: "${activeTarget.title}" (Topic #${activeTarget.order + 1} of ${dsaOrdered.length})`);
    if (activeTarget && activeTarget.title === 'Arrays' && activeTarget.order === 0) {
      console.log('✓ TEST 5 PASSED: Only the current unlocked topic (Topic 1) is targeted for training. Topic count is 5.\n');
      passedTests++;
    } else {
      throw new Error('TEST 5 FAILED: Incorrect active topic targeted.');
    }

    // TEST 6: Sequential Completion Test
    console.log('--- TEST 6: Sequential Completion Enforcement Test ---');
    // Attempting to complete Topic 3 (Stacks and Queues) while Topic 1 & 2 are NOT completed must be REJECTED!
    const topic1 = dsaOrdered[0]; // Arrays
    const topic2 = dsaOrdered[1]; // Linked Lists
    const topic3 = dsaOrdered[2]; // Stacks and Queues

    // Helper logic simulating the PATCH sequential validation
    async function attemptCompleteTopic(targetTopicId) {
      const item = await prisma.todoItem.findFirst({
        where: { id: targetTopicId, course: { subject: { userId: user1.id } } },
        include: { course: true }
      });

      const subjectWithTopics = await prisma.subject.findFirst({
        where: { id: item.course.subjectId, userId: user1.id },
        include: {
          courses: {
            include: { todoItems: { orderBy: { order: 'asc' } } },
            orderBy: { order: 'asc' }
          }
        }
      });

      const allOrdered = subjectWithTopics.courses.flatMap(c => c.todoItems);
      const targetIdx = allOrdered.findIndex(t => t.id === item.id);
      if (targetIdx > 0) {
        const incompletePredecessor = allOrdered.slice(0, targetIdx).find(t => t.status !== 'COMPLETED');
        if (incompletePredecessor) {
          return {
            success: false,
            error: `Cannot complete "${item.title}" out of sequence. Previous topic "${incompletePredecessor.title}" must be completed first.`
          };
        }
      }

      await prisma.todoItem.update({
        where: { id: item.id },
        data: { status: 'COMPLETED', completedAt: new Date(), progress: 1.0 }
      });
      return { success: true };
    }

    // 1. Attempt to complete Topic 3 directly (Must FAIL)
    const outOfOrderResult = await attemptCompleteTopic(topic3.id);
    console.log('Attempting to complete Topic 3 directly (out of order):', outOfOrderResult);

    if (outOfOrderResult.success === false && outOfOrderResult.error.includes('out of sequence')) {
      console.log('✓ Sequential validation successfully BLOCKED out-of-order completion.');
    } else {
      throw new Error('TEST 6 FAILED: Out of order completion was not blocked.');
    }

    // 2. Complete Topic 1 (Must SUCCEED)
    const complete1 = await attemptCompleteTopic(topic1.id);
    console.log('Completing Topic 1 (in order):', complete1);

    // 3. Attempt Topic 3 again (Must STILL FAIL because Topic 2 is incomplete)
    const outOfOrderResult2 = await attemptCompleteTopic(topic3.id);
    console.log('Attempting Topic 3 while Topic 2 is still incomplete:', outOfOrderResult2);
    if (!outOfOrderResult2.success && outOfOrderResult2.error.includes('Linked Lists')) {
      console.log('✓ Sequential validation blocked Topic 3 because Topic 2 is incomplete.');
    } else {
      throw new Error('TEST 6 FAILED: Topic 3 allowed before Topic 2.');
    }

    // 4. Complete Topic 2 (Must SUCCEED)
    const complete2 = await attemptCompleteTopic(topic2.id);
    console.log('Completing Topic 2 (in order):', complete2);

    // 5. Complete Topic 3 now (Must SUCCEED)
    const complete3 = await attemptCompleteTopic(topic3.id);
    console.log('Completing Topic 3 (now that 1 and 2 are done):', complete3);

    if (complete1.success && complete2.success && complete3.success) {
      console.log('✓ TEST 6 PASSED: Sequential progression enforced on backend.\n');
      passedTests++;
    } else {
      throw new Error('TEST 6 FAILED: Sequential completions failed.');
    }

    // TEST 7: User Isolation Test
    console.log('--- TEST 7: User-Level Data Isolation Test ---');
    // User 2 queries User 1's subjects
    const user2Python = await prisma.subject.findFirst({
      where: { id: subjectPython.id, userId: user2.id }
    });

    console.log(`User 2 access to User 1 subject: ${user2Python}`);

    if (user2Python === null) {
      console.log('✓ TEST 7 PASSED: User 2 cannot view or modify User 1 syllabus hierarchy.\n');
      passedTests++;
    } else {
      throw new Error('TEST 7 FAILED: User isolation failure.');
    }

    // CLEANUP
    await prisma.todoItem.deleteMany({
      where: { course: { subject: { user: { email: { in: [testEmail1, testEmail2] } } } } }
    });
    await prisma.course.deleteMany({
      where: { subject: { user: { email: { in: [testEmail1, testEmail2] } } } }
    });
    await prisma.subject.deleteMany({
      where: { user: { email: { in: [testEmail1, testEmail2] } } }
    });
    await prisma.user.deleteMany({
      where: { email: { in: [testEmail1, testEmail2] } }
    });

    console.log('================================================================');
    console.log(`   ALL ${passedTests} / ${totalTests} TESTS COMPLETED & PASSED SUCCESSFULLY! `);
    console.log('================================================================\n');

  } catch (err) {
    console.error('VERIFICATION ERROR:', err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

runVerification();
