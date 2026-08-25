import { NextRequest, NextResponse } from 'next/server';
import { extractSyllabusFromImages, normalizeAndEstimateTopicTitle } from '@/lib/ai/gemini';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { images = [] } = body;

    if (!images || images.length === 0) {
      return NextResponse.json({
        success: false,
        error: 'No syllabus images provided for extraction.',
      }, { status: 400 });
    }

    // 1. If Gemini API key is configured, run AI OCR extraction
    if (process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY) {
      try {
        const extractedData = await extractSyllabusFromImages(images);
        const courses = extractedData.courses || extractedData.units || [];
        const topicTitles: string[] = [];

        courses.forEach((course: any) => {
          (course.todoItems || course.topics || []).forEach((item: any) => {
            const rawTitle = typeof item === 'string' ? item : item.title || item.normalizedTitle;
            if (rawTitle && rawTitle.trim() && !topicTitles.includes(rawTitle.trim())) {
              topicTitles.push(rawTitle.trim());
            }
          });
        });

        if (courses.length > 0 && topicTitles.length > 0) {
          return NextResponse.json({
            success: true,
            courses,
            detectedTopics: topicTitles,
            detectedSubjectName: extractedData.subjectName || null,
          });
        }
      } catch (aiErr: any) {
        console.warn('Gemini OCR extraction error:', aiErr?.message || aiErr);
        return NextResponse.json({
          success: false,
          error: aiErr.message || 'Failed to extract curriculum from screenshots.',
        }, { status: 500 });
      }
    }

    return NextResponse.json({
      success: false,
      error: 'Could not extract syllabus topics from uploaded images. Please ensure the images contain readable text or use manual text entry.',
    }, { status: 400 });
  } catch (error: any) {
    console.error('API /syllabus/extract error:', error);
    return NextResponse.json({
      success: false,
      error: error.message || 'Failed to extract topics from screenshots.',
    }, { status: 500 });
  }
}
