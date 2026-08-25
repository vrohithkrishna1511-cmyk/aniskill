import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

async function getSafeSession() {
  try {
    return await getServerSession(authOptions);
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSafeSession();
    const email = session?.user?.email?.toLowerCase().trim();
    if (!email) {
      return NextResponse.json({ success: false, error: 'Unauthorized. Please sign in.' }, { status: 401 });
    }

    const body = await req.json();
    const {
      action = 'START',
      sessionId,
      durationSeconds = 0,
      itemsCovered = [],
      topicsCovered = []
    } = body;
    const coveredList: string[] = itemsCovered.length > 0 ? itemsCovered : topicsCovered;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json({ success: false, error: 'User not found.' }, { status: 404 });
    }

    if (action === 'START') {
      const studySession = await prisma.studySession.create({
        data: {
          userId: user.id,
          startedAt: new Date(),
          status: 'IN_PROGRESS',
          itemsCovered: JSON.stringify(coveredList),
        },
      });
      return NextResponse.json({ success: true, session: studySession });
    }

    if (action === 'END_TRAINING') {
      const minutesSpentPerTopic = coveredList.length > 0
        ? Math.max(1, Math.round(Number(durationSeconds) / 60 / coveredList.length))
        : 15;

      let studySession = null;
      if (sessionId) {
        try {
          studySession = await prisma.studySession.update({
            where: { id: sessionId },
            data: {
              stoppedAt: new Date(),
              durationSeconds: Number(durationSeconds),
              status: 'COMPLETED',
              itemsCovered: JSON.stringify(coveredList),
            },
          });
        } catch (e) {
          // Fallback if session wasn't created prior
          studySession = await prisma.studySession.create({
            data: {
              id: sessionId,
              userId: user.id,
              startedAt: new Date(Date.now() - Math.max(60, Number(durationSeconds)) * 1000),
              stoppedAt: new Date(),
              durationSeconds: Number(durationSeconds),
              status: 'COMPLETED',
              itemsCovered: JSON.stringify(coveredList),
            },
          });
        }
      } else {
        studySession = await prisma.studySession.create({
          data: {
            userId: user.id,
            startedAt: new Date(Date.now() - Math.max(60, Number(durationSeconds)) * 1000),
            stoppedAt: new Date(),
            durationSeconds: Number(durationSeconds),
            status: 'COMPLETED',
            itemsCovered: JSON.stringify(coveredList),
          },
        });
      }

      for (const itemRef of coveredList) {
        // Match by ID or by title for the current user
        const item = await prisma.todoItem.findFirst({
          where: {
            OR: [
              { id: itemRef, course: { subject: { userId: user.id } } },
              { title: itemRef, course: { subject: { userId: user.id } } },
              { normalizedTitle: itemRef, course: { subject: { userId: user.id } } }
            ]
          },
          include: {
            course: true,
          },
        });

        if (item) {
          // Enforce sequential completion
          const subjectWithTopics = await prisma.subject.findFirst({
            where: { id: item.course.subjectId, userId: user.id },
            include: {
              courses: {
                include: {
                  todoItems: { orderBy: { order: 'asc' } },
                },
                orderBy: { order: 'asc' },
              },
            },
          });

          if (subjectWithTopics) {
            const allOrderedTopics = subjectWithTopics.courses.flatMap((c) => c.todoItems);
            const targetIndex = allOrderedTopics.findIndex((t) => t.id === item.id);
            if (targetIndex > 0) {
              const incompletePredecessor = allOrderedTopics.slice(0, targetIndex).find((t) => t.status !== 'COMPLETED');
              if (incompletePredecessor) {
                // Skip out-of-sequence completion
                continue;
              }
            }
          }

          const newActual = item.actualMinutes + minutesSpentPerTopic;
          const newAttempts = item.attemptCount + 1;

          await prisma.todoItem.update({
            where: { id: item.id },
            data: {
              actualMinutes: newActual,
              attemptCount: newAttempts,
              status: 'COMPLETED',
              completedAt: item.completedAt || new Date(),
              lastStudiedAt: new Date(),
              progress: 1.0,
            }
          });
        }
      }

      // Minimum 1 hour (3600 seconds) required for valid study day requirement
      const isValidDuration = Number(durationSeconds) >= 3600;

      return NextResponse.json({
        success: true,
        session,
        isValidDuration,
        message: isValidDuration
          ? 'Minimum 1-hour study requirement satisfied! Proceed to daily AI quiz.'
          : 'Study session recorded. Note: Minimum 1 hour study required to complete daily streak.',
      });
    }

    return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    console.error('API /study/session error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
