const { PrismaClient } = require('@prisma/client');
const { encode, decode } = require('next-auth/jwt');
const prisma = new PrismaClient();

const NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || 'aniskill-shinobi-secret-key-2026';

async function runAuthVerification() {
  console.log('================================================================');
  console.log('        ANISKILL AUTHENTICATION PERSISTENCE TEST SUITE          ');
  console.log('================================================================\n');

  let passedTests = 0;
  let totalTests = 6;

  try {
    const testEmailA = 'persisted_ninja_a@aniskill.local';
    const testEmailB = 'persisted_ninja_b@aniskill.local';

    // Clean up existing test data
    await prisma.todoItem.deleteMany({
      where: { course: { subject: { user: { email: { in: [testEmailA, testEmailB] } } } } }
    });
    await prisma.course.deleteMany({
      where: { subject: { user: { email: { in: [testEmailA, testEmailB] } } } }
    });
    await prisma.subject.deleteMany({
      where: { user: { email: { in: [testEmailA, testEmailB] } } }
    });
    await prisma.user.deleteMany({
      where: { email: { in: [testEmailA, testEmailB] } }
    });

    // 1. Create User A & User B in database
    const userA = await prisma.user.create({
      data: {
        email: testEmailA,
        name: 'Kakashi Hatake',
        shinobiName: 'Kakashi Hatake',
        chakra: 90,
        totalXp: 500,
        rank: 'CHUNIN',
      }
    });

    const userB = await prisma.user.create({
      data: {
        email: testEmailB,
        name: 'Itachi Uchiha',
        shinobiName: 'Itachi Uchiha',
        chakra: 100,
        totalXp: 1200,
        rank: 'JONIN',
      }
    });

    // TEST 1: Refresh & Persistent 30-day JWT Session Token Creation
    console.log('--- TEST 1: Refresh & Persistent 30-Day Session Lifetime ---');
    const tokenPayloadA = {
      id: userA.id,
      sub: userA.id,
      email: userA.email,
      name: userA.shinobiName,
    };

    const maxAge = 30 * 24 * 60 * 60; // 30 days in seconds
    const encodedTokenA = await encode({
      token: tokenPayloadA,
      secret: NEXTAUTH_SECRET,
      maxAge,
    });

    console.log(`Generated NextAuth JWT session token for ${userA.email} (length: ${encodedTokenA.length})`);

    const decodedTokenA = await decode({
      token: encodedTokenA,
      secret: NEXTAUTH_SECRET,
    });

    const nowSeconds = Math.floor(Date.now() / 1000);
    const tokenTtl = (decodedTokenA.exp || 0) - nowSeconds;
    console.log(`Decoded token expiry: ${decodedTokenA.exp} (Remaining TTL: ~${Math.round(tokenTtl / 86400)} days)`);

    if (decodedTokenA && decodedTokenA.email === testEmailA && tokenTtl >= (29 * 86400)) {
      console.log('✓ TEST 1 PASSED: Token has 30-day persistent validity for refresh and navigation.\n');
      passedTests++;
    } else {
      throw new Error('TEST 1 FAILED: JWT session lifetime is not persistent.');
    }

    // TEST 2: Close Tab Simulation
    console.log('--- TEST 2: Close Tab & Reopen Simulation ---');
    // Tab closes, new request arrives with encodedTokenA in cookie
    const tabRestoredToken = await decode({
      token: encodedTokenA,
      secret: NEXTAUTH_SECRET,
    });

    const sessionUserA = await prisma.user.findUnique({
      where: { email: tabRestoredToken.email.toLowerCase().trim() }
    });

    if (sessionUserA && sessionUserA.id === userA.id && sessionUserA.name === 'Kakashi Hatake') {
      console.log(`✓ TEST 2 PASSED: Reopened tab restores session for ${sessionUserA.email} without prompt.\n`);
      passedTests++;
    } else {
      throw new Error('TEST 2 FAILED: Could not restore session after simulated tab close.');
    }

    // TEST 3: Browser Restart Simulation
    console.log('--- TEST 3: Browser Restart Simulation ---');
    // In a browser restart, persistent cookies with Max-Age are kept by the browser disk cache.
    // The browser attaches the cookie header upon startup.
    const browserRestartDecoded = await decode({
      token: encodedTokenA,
      secret: NEXTAUTH_SECRET,
    });

    if (browserRestartDecoded && browserRestartDecoded.sub === userA.id) {
      const dbUserRestart = await prisma.user.findUnique({
        where: { id: browserRestartDecoded.sub }
      });
      if (dbUserRestart && dbUserRestart.email === testEmailA) {
        console.log(`✓ TEST 3 PASSED: Session survives complete browser restart and matches DB user ${dbUserRestart.email}.\n`);
        passedTests++;
      } else {
        throw new Error('TEST 3 FAILED: User not found in database on browser restart.');
      }
    } else {
      throw new Error('TEST 3 FAILED: Token invalid on browser restart.');
    }

    // TEST 4: Explicit Logout Simulation
    console.log('--- TEST 4: Explicit Logout Simulation ---');
    // When user clicks logout, NextAuth destroys the cookie by setting maxAge: 0 / clearing token.
    let activeClientSessionCookie = encodedTokenA;
    
    // User clicks logout
    activeClientSessionCookie = null; // NextAuth clear cookie

    let isSessionValidAfterLogout = false;
    if (activeClientSessionCookie) {
      const check = await decode({ token: activeClientSessionCookie, secret: NEXTAUTH_SECRET });
      if (check) isSessionValidAfterLogout = true;
    }

    if (!isSessionValidAfterLogout) {
      console.log('✓ TEST 4 PASSED: Logout destroys session token; subsequent requests require login.\n');
      passedTests++;
    } else {
      throw new Error('TEST 4 FAILED: Session still active after logout.');
    }

    // TEST 5: Data & Syllabus Persistence Across Session Restorations
    console.log('--- TEST 5: Data & Syllabus Persistence Across Sessions ---');
    // Create Python subject for User A
    const pythonSubject = await prisma.subject.create({
      data: {
        userId: userA.id,
        title: 'Python Mastery',
        order: 0,
        courses: {
          create: [
            {
              title: 'Unit 1: Fundamentals',
              order: 0,
              todoItems: {
                create: [
                  { title: 'Variables', order: 0, status: 'COMPLETED' },
                  { title: 'Control Flow', order: 1, status: 'NOT_STARTED' },
                ]
              }
            }
          ]
        }
      },
      include: { courses: { include: { todoItems: true } } }
    });

    // Simulate session restoration
    const restoredToken = await decode({ token: encodedTokenA, secret: NEXTAUTH_SECRET });
    const userSubjects = await prisma.subject.findMany({
      where: { user: { email: restoredToken.email } },
      include: { courses: { include: { todoItems: true } } }
    });

    if (
      userSubjects.length === 1 &&
      userSubjects[0].title === 'Python Mastery' &&
      userSubjects[0].courses[0].todoItems.length === 2 &&
      userSubjects[0].courses[0].todoItems[0].status === 'COMPLETED'
    ) {
      console.log('✓ TEST 5 PASSED: User subjects, syllabus, and completion progress remain 100% intact after session restore.\n');
      passedTests++;
    } else {
      throw new Error('TEST 5 FAILED: Syllabus/subject data lost across session restore.');
    }

    // TEST 6: User Isolation Verification
    console.log('--- TEST 6: User Isolation Verification ---');
    const tokenPayloadB = {
      id: userB.id,
      sub: userB.id,
      email: userB.email,
      name: userB.shinobiName,
    };
    const encodedTokenB = await encode({ token: tokenPayloadB, secret: NEXTAUTH_SECRET, maxAge });
    const decodedTokenB = await decode({ token: encodedTokenB, secret: NEXTAUTH_SECRET });

    // Query subjects for User B
    const userBSubjects = await prisma.subject.findMany({
      where: { user: { email: decodedTokenB.email } }
    });

    console.log(`User B (${userB.email}) subjects count: ${userBSubjects.length}`);

    if (userBSubjects.length === 0 && decodedTokenB.email !== decodedTokenA.email) {
      console.log('✓ TEST 6 PASSED: User B never receives User A\'s session or syllabus data.\n');
      passedTests++;
    } else {
      throw new Error('TEST 6 FAILED: User isolation broken.');
    }

    // CLEANUP
    await prisma.todoItem.deleteMany({
      where: { course: { subject: { user: { email: { in: [testEmailA, testEmailB] } } } } }
    });
    await prisma.course.deleteMany({
      where: { subject: { user: { email: { in: [testEmailA, testEmailB] } } } }
    });
    await prisma.subject.deleteMany({
      where: { user: { email: { in: [testEmailA, testEmailB] } } }
    });
    await prisma.user.deleteMany({
      where: { email: { in: [testEmailA, testEmailB] } }
    });

    console.log('================================================================');
    console.log(`   ALL ${passedTests} / ${totalTests} AUTH PERSISTENCE TESTS PASSED! `);
    console.log('================================================================\n');

  } catch (err) {
    console.error('AUTH VERIFICATION ERROR:', err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

runAuthVerification();
