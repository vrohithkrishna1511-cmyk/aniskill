'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  Clock,
  Zap,
  Target,
  Sparkles,
  BookOpen,
  Plus
} from 'lucide-react';
import { Subject, TodoItem } from '../../types';

interface FlatTopic extends TodoItem {
  courseId?: string;
  courseTitle?: string;
}

interface TopicSelectorProps {
  subject: Subject;
  selectedTopicIds: string[];
  completedTopicIds: Set<string>;
  onToggleTopic: (topicId: string) => void;
  onSelectAll?: () => void;
  onClearAll?: () => void;
  onChangeSubject: () => void;
  onStartTraining: () => void;
}

export const TopicSelector: React.FC<TopicSelectorProps> = ({
  subject,
  selectedTopicIds,
  completedTopicIds,
  onToggleTopic,
  onChangeSubject,
  onStartTraining
}) => {
  // Extract all topics from subject's courses in exact order
  const allOrderedTopics: FlatTopic[] = [];
  (subject.courses || subject.chapters || []).forEach(c => {
    (c.todoItems || c.topics || []).forEach((t: TodoItem) => {
      allOrderedTopics.push({
        ...t,
        courseId: c.id,
        courseTitle: c.title
      });
    });
  });

  const [difficultyFilter, setDifficultyFilter] = useState<'ALL' | 'EASY' | 'MODERATE' | 'HARD' | 'ADVANCED'>('ALL');

  // Compute sequential states: COMPLETED, CURRENT (Unlocked), LOCKED
  let foundCurrent = false;
  const topicsWithProgression = allOrderedTopics.map((topic, index) => {
    const isCompleted = Boolean(
      topic.completed ||
      topic.status === 'COMPLETED' ||
      completedTopicIds.has(topic.id) ||
      completedTopicIds.has(topic.title)
    );

    if (isCompleted) {
      return { topic, state: 'COMPLETED' as const, index };
    } else if (!foundCurrent) {
      foundCurrent = true;
      return { topic, state: 'CURRENT' as const, index };
    } else {
      return { topic, state: 'LOCKED' as const, index };
    }
  });

  const currentTopicItem = topicsWithProgression.find(t => t.state === 'CURRENT')?.topic || allOrderedTopics[0];
  const completedCountInSubject = topicsWithProgression.filter(t => t.state === 'COMPLETED').length;
  const currentProgressionIndex = topicsWithProgression.findIndex(t => t.state === 'CURRENT');
  const displayProgressionNumber = currentProgressionIndex >= 0 ? currentProgressionIndex + 1 : allOrderedTopics.length;

  const filteredTopics = topicsWithProgression.filter(({ topic }) => {
    if (difficultyFilter === 'ALL') return true;
    const diff = topic.difficulty === 'EASY' ? 'EASY' : topic.difficulty === 'ADVANCED' ? 'ADVANCED' : (topic.difficulty === 'HARD' || topic.difficulty === 'COMPLEX' || topic.difficulty === 'VERY_HARD') ? 'HARD' : 'MODERATE';
    return diff === difficultyFilter;
  });

  // Calculate target minutes for the current active topic
  const activeTopicTargetMinutes = currentTopicItem?.targetMinutes || currentTopicItem?.requiredMinutes || 20;

  // 1. EMPTY TOPICS STATE
  if (allOrderedTopics.length === 0) {
    return (
      <div className="w-full space-y-6">
        <div className="flex items-center space-x-3 pb-4 border-b border-zinc-800/80">
          <button
            onClick={onChangeSubject}
            className="px-3.5 py-2 rounded-xl text-xs font-hud font-bold text-gray-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-all flex items-center space-x-2 cursor-pointer group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            <span>CHANGE SUBJECT</span>
          </button>
          <div className="h-6 w-px bg-zinc-800" />
          <h2 className="text-xl sm:text-2xl font-extrabold font-hud text-white tracking-wider uppercase">
            {subject.title}
          </h2>
        </div>

        <div className="w-full max-w-2xl mx-auto text-center py-12 px-6 rounded-3xl bg-zinc-950/80 border border-zinc-800/90 shadow-2xl space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-orange-500/10 border border-orange-500/30 flex items-center justify-center mx-auto text-orange-400 animate-pulse">
            <BookOpen className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h3 className="text-xl sm:text-2xl font-extrabold font-hud text-white tracking-wider uppercase">
              NO TOPICS IMPORTED YET
            </h3>
            <p className="text-sm font-body text-gray-400 max-w-md mx-auto">
              This subject does not have any topics in your Syllabus yet. Import or paste topics to begin training.
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={onChangeSubject}
              className="px-5 py-3 rounded-xl font-hud font-bold text-xs text-gray-300 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-all cursor-pointer"
            >
              CHOOSE ANOTHER SUBJECT
            </button>

            <Link
              href="/syllabus"
              className="inline-flex items-center space-x-2 px-6 py-3 rounded-xl font-hud font-extrabold text-xs tracking-widest text-black bg-gradient-to-r from-orange-500 via-amber-400 to-orange-500 hover:from-orange-400 hover:to-amber-300 transition-all shadow-[0_0_20px_rgba(255,107,0,0.4)] transform hover:scale-105"
            >
              <Plus className="w-4 h-4" />
              <span>IMPORT TOPICS IN SYLLABUS</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full relative space-y-6">
      {/* TOP BAR / NAVIGATION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-800/80">
        <div className="flex items-center space-x-3 flex-wrap gap-2">
          <button
            onClick={onChangeSubject}
            className="px-3.5 py-2 rounded-xl text-xs font-hud font-bold text-gray-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-all flex items-center space-x-2 cursor-pointer group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            <span>CHANGE SUBJECT</span>
          </button>

          <div className="h-6 w-px bg-zinc-800 hidden sm:block" />

          <div>
            <div className="flex items-center space-x-2">
              <span className="text-[10px] font-hud text-orange-400 tracking-widest uppercase font-bold">
                STAGE 2 • SYLLABUS PROGRESSION PATHWAY
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold font-hud text-white tracking-wider uppercase flex items-center space-x-2 break-words">
              <span>{subject.title} CURRICULUM</span>
            </h2>
          </div>
        </div>

        {/* METRICS BADGES */}
        <div className="flex items-center space-x-3">
          <div className="px-3.5 py-1.5 rounded-xl bg-zinc-900/80 border border-zinc-800 text-[11px] font-hud text-gray-400 flex items-center space-x-1.5">
            <BookOpen className="w-3.5 h-3.5 text-zinc-400" />
            <span>TOTAL: <strong className="text-white">{allOrderedTopics.length}</strong></span>
          </div>

          <div className="px-3.5 py-1.5 rounded-full bg-emerald-950/40 border border-emerald-500/30 text-[11px] font-hud text-emerald-400 flex items-center space-x-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>COMPLETED: <strong className="text-emerald-300">{completedCountInSubject}/{allOrderedTopics.length}</strong></span>
          </div>
        </div>
      </div>

      {/* PRACTICE LEVEL FILTER TABS */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-1 text-xs font-hud scrollbar-none">
        <button
          onClick={() => setDifficultyFilter('ALL')}
          className={`px-3 py-1.5 rounded-xl border transition-all cursor-pointer whitespace-nowrap ${
            difficultyFilter === 'ALL'
              ? 'bg-orange-500 border-orange-400 text-black font-extrabold shadow'
              : 'bg-zinc-900/80 border-zinc-800 text-gray-400 hover:text-white'
          }`}
        >
          ALL TOPICS ({allOrderedTopics.length})
        </button>
        <button
          onClick={() => setDifficultyFilter('EASY')}
          className={`px-3 py-1.5 rounded-xl border transition-all cursor-pointer whitespace-nowrap ${
            difficultyFilter === 'EASY'
              ? 'bg-emerald-500 border-emerald-400 text-black font-extrabold shadow'
              : 'bg-emerald-950/20 border-emerald-500/30 text-emerald-400 hover:bg-emerald-900/30'
          }`}
        >
          LEVEL 1 — EASY
        </button>
        <button
          onClick={() => setDifficultyFilter('MODERATE')}
          className={`px-3 py-1.5 rounded-xl border transition-all cursor-pointer whitespace-nowrap ${
            difficultyFilter === 'MODERATE'
              ? 'bg-amber-500 border-amber-400 text-black font-extrabold shadow'
              : 'bg-amber-950/20 border-amber-500/30 text-amber-400 hover:bg-amber-900/30'
          }`}
        >
          LEVEL 2 — MODERATE
        </button>
        <button
          onClick={() => setDifficultyFilter('HARD')}
          className={`px-3 py-1.5 rounded-xl border transition-all cursor-pointer whitespace-nowrap ${
            difficultyFilter === 'HARD'
              ? 'bg-rose-500 border-rose-400 text-black font-extrabold shadow'
              : 'bg-rose-950/20 border-rose-500/30 text-rose-400 hover:bg-rose-900/30'
          }`}
        >
          LEVEL 3 — HARD
        </button>
        <button
          onClick={() => setDifficultyFilter('ADVANCED')}
          className={`px-3 py-1.5 rounded-xl border transition-all cursor-pointer whitespace-nowrap ${
            difficultyFilter === 'ADVANCED'
              ? 'bg-purple-500 border-purple-400 text-black font-extrabold shadow'
              : 'bg-purple-950/20 border-purple-500/30 text-purple-400 hover:bg-purple-900/30'
          }`}
        >
          LEVEL 4 — ADVANCED
        </button>
      </div>

      {/* PROGRESSION INFO BANNER */}
      <div className="p-4 sm:p-5 rounded-2xl bg-zinc-950/80 border border-zinc-800/90 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center space-x-2 text-xs font-hud text-gray-300">
          <Sparkles className="w-4 h-4 text-orange-400 animate-pulse" />
          <span>
            Syllabus progression unlocks sequentially. Master each topic in order to advance.
          </span>
        </div>

        <div className="flex items-center space-x-2 text-xs font-hud">
          <span className="text-gray-400">CURRENT TARGET:</span>
          <span className="text-orange-400 font-bold px-2.5 py-1 rounded-lg bg-orange-950/60 border border-orange-500/30">
            TOPIC {displayProgressionNumber} OF {allOrderedTopics.length}
          </span>
        </div>
      </div>

      {/* TOPICS LIST WITH SEQUENTIAL STATES */}
      <div className="space-y-3">
        {filteredTopics.map(({ topic, state, index }) => {
          const isCurrent = state === 'CURRENT';
          const isCompleted = state === 'COMPLETED';
          const isLocked = state === 'LOCKED';

          const diff =
            topic.difficulty === 'EASY'
              ? 'EASY'
              : topic.difficulty === 'ADVANCED'
              ? 'ADVANCED'
              : topic.difficulty === 'HARD' || topic.difficulty === 'COMPLEX' || topic.difficulty === 'VERY_HARD'
              ? 'HARD'
              : 'MODERATE';

          const targetM = topic.targetMinutes || topic.requiredMinutes || (diff === 'EASY' ? 15 : diff === 'ADVANCED' ? 45 : diff === 'HARD' ? 30 : 20);

          const diffBadge =
            diff === 'EASY'
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400'
              : diff === 'ADVANCED'
              ? 'bg-purple-500/10 border-purple-500/40 text-purple-400'
              : diff === 'HARD'
              ? 'bg-rose-500/10 border-rose-500/40 text-rose-400'
              : 'bg-amber-500/10 border-amber-500/40 text-amber-400';

          return (
            <motion.div
              key={topic.id || index}
              onClick={() => {
                if (isCurrent) {
                  onToggleTopic(topic.id || topic.title);
                }
              }}
              whileHover={isCurrent ? { scale: 1.005 } : {}}
              whileTap={isCurrent ? { scale: 0.995 } : {}}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.02, duration: 0.2 }}
              className={`p-4 sm:p-5 rounded-2xl border transition-all duration-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none ${
                isCurrent
                  ? 'bg-orange-950/30 border-orange-500/80 shadow-[0_0_25px_rgba(255,107,0,0.2)] ring-1 ring-orange-500/50 cursor-pointer'
                  : isCompleted
                  ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-300'
                  : 'bg-zinc-950/40 border-zinc-900 text-zinc-600 opacity-60 cursor-not-allowed'
              }`}
            >
              {/* LEFT: STATUS ICON + NUMBER + TITLE */}
              <div className="flex items-start sm:items-center space-x-3.5 flex-1 min-w-0">
                <div className="pt-0.5 sm:pt-0 flex-shrink-0">
                  {isCompleted ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  ) : isCurrent ? (
                    <div className="w-5 h-5 rounded-full bg-orange-500 flex items-center justify-center shadow-[0_0_10px_rgba(255,107,0,0.5)]">
                      <Zap className="w-3 h-3 text-black fill-current" />
                    </div>
                  ) : (
                    <Lock className="w-4 h-4 text-zinc-600" />
                  )}
                </div>

                <span className={`text-xs font-hud font-extrabold flex-shrink-0 pt-0.5 sm:pt-0 ${
                  isCurrent ? 'text-orange-400' : isCompleted ? 'text-emerald-400' : 'text-zinc-600'
                }`}>
                  #{index + 1}
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center space-x-2 flex-wrap">
                    <h4
                      className={`font-title font-bold text-sm sm:text-base break-words ${
                        isCurrent
                          ? 'text-white'
                          : isCompleted
                          ? 'text-emerald-100'
                          : 'text-zinc-500'
                      }`}
                    >
                      {topic.title}
                    </h4>

                    {isCompleted && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-500/40 text-emerald-400 text-[10px] font-hud font-bold inline-flex items-center space-x-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        <span>COMPLETED</span>
                      </span>
                    )}

                    {isCurrent && (
                      <span className="px-2 py-0.5 rounded-md bg-orange-950/80 border border-orange-500/50 text-orange-300 text-[10px] font-hud font-bold inline-flex items-center space-x-1 animate-pulse">
                        <span>▶ CURRENT TARGET</span>
                      </span>
                    )}

                    {isLocked && (
                      <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-500 text-[10px] font-hud inline-flex items-center space-x-1">
                        <Lock className="w-2.5 h-2.5" />
                        <span>LOCKED</span>
                      </span>
                    )}
                  </div>

                  {topic.courseTitle && (
                    <p className="text-xs font-body text-gray-500 line-clamp-1 mt-0.5">
                      Chapter: {topic.courseTitle}
                    </p>
                  )}
                </div>
              </div>

              {/* RIGHT: DIFFICULTY & TARGET TIME BADGES */}
              <div className="flex items-center space-x-2.5 flex-shrink-0 self-end sm:self-center">
                <span className={`px-2.5 py-1 rounded-lg border text-[10px] font-hud font-bold uppercase tracking-wider ${diffBadge}`}>
                  {diff}
                </span>

                <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[10px] font-hud font-bold text-orange-400 flex items-center space-x-1">
                  <Clock className="w-3 h-3" />
                  <span>{targetM} MIN</span>
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* BOTTOM ACTION BAR */}
      <div className="sticky bottom-4 z-20 mt-8 p-4 sm:p-5 rounded-2xl bg-zinc-950/95 border border-zinc-800/90 backdrop-blur-md shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center space-x-4 text-center sm:text-left">
          <div className="w-10 h-10 rounded-xl bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-400">
            <Target className="w-5 h-5" />
          </div>

          <div>
            <div className="text-xs font-hud text-gray-400 uppercase tracking-wider">
              ACTIVE TRAINING TARGET
            </div>
            <div className="text-sm sm:text-base font-hud font-extrabold text-white">
              <span className="text-orange-400">{currentTopicItem ? currentTopicItem.title : 'All Topics Completed'}</span>
              <span className="text-zinc-600 mx-2">•</span>
              <span className="text-cyan-400">{activeTopicTargetMinutes} MIN Target</span>
              <span className="text-zinc-600 mx-2">•</span>
              <span className="text-zinc-400 text-xs">Progression: {displayProgressionNumber} / {allOrderedTopics.length}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-3 w-full sm:w-auto">
          <button
            onClick={onChangeSubject}
            className="px-4 py-3.5 rounded-xl text-xs font-hud font-bold text-gray-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 transition-all cursor-pointer"
          >
            CHANGE SUBJECT
          </button>

          <button
            onClick={onStartTraining}
            className="flex-1 sm:flex-initial px-8 py-3.5 rounded-xl font-hud font-extrabold text-xs tracking-widest flex items-center justify-center space-x-2 transition-all text-black bg-gradient-to-r from-orange-500 via-amber-400 to-orange-500 hover:from-orange-400 hover:to-amber-300 shadow-[0_0_25px_rgba(255,107,0,0.5)] transform hover:scale-[1.02] cursor-pointer"
          >
            <Zap className="w-4 h-4 fill-current" />
            <span>START TRAINING</span>
          </button>
        </div>
      </div>
    </div>
  );
};
