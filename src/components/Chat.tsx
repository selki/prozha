import { useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquarePlus, Send, X } from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import {
  formatExactTimestamp,
  formatNumber,
  formatRelativeDate,
} from '../lib/format';
import {
  buildThreadId,
  sendProjectMessage,
  subscribeThreadMessages,
} from '../services/messaging';
import {
  THREAD_PHASE_LABELS,
  type ProjectItem,
  type ProjectThreadItem,
  type ThreadMessageItem,
} from '../types';

interface ChatProps {
  onOpenProject: (project: ProjectItem) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

interface NewConversationCandidate {
  project: ProjectItem;
  freelancerId: string;
  freelancerName: string;
  counterpartLabel: string;
}

function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'ک';
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`;
  }
  return trimmed.slice(0, 2);
}

export function Chat({ onOpenProject, onNotify }: ChatProps) {
  const { user, profile, projects, projectThreads } = useMarketplace();

  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [draftTarget, setDraftTarget] = useState<NewConversationCandidate | null>(null);
  const [showNewPicker, setShowNewPicker] = useState(false);

  const [messages, setMessages] = useState<ThreadMessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Select first available thread automatically if none selected and not composing a new thread
  useEffect(() => {
    if (!draftTarget && !selectedThreadId && projectThreads.length > 0) {
      setSelectedThreadId(projectThreads[0].id);
    }
  }, [projectThreads, selectedThreadId, draftTarget]);

  const activeThread = useMemo<ProjectThreadItem | null>(() => {
    if (draftTarget) {
      const expectedId = buildThreadId(draftTarget.project.id, draftTarget.freelancerId);
      return projectThreads.find((t) => t.id === expectedId) || null;
    }
    return projectThreads.find((t) => t.id === selectedThreadId) || null;
  }, [projectThreads, selectedThreadId, draftTarget]);

  // Projects the user can start a brand-new real-time Firestore chat on directly from WorkspaceView
  const newChatCandidates = useMemo<NewConversationCandidate[]>(() => {
    if (!user || !profile) return [];
    const existingIds = new Set(projectThreads.map((t) => t.id));
    const list: NewConversationCandidate[] = [];

    for (const proj of projects) {
      if (proj.isLocalPreview) continue;

      // Case 1: User is project owner & project has an assigned freelancer
      if (proj.clientId === user.uid && proj.selectedFreelancerId) {
        const tid = buildThreadId(proj.id, proj.selectedFreelancerId);
        if (!existingIds.has(tid)) {
          list.push({
            project: proj,
            freelancerId: proj.selectedFreelancerId,
            freelancerName: proj.selectedFreelancerName || 'فریلنسر پروژه',
            counterpartLabel: `فریلنسر: ${proj.selectedFreelancerName || 'مجری پروژه'}`,
          });
        }
        continue;
      }

      // Case 2: User is a freelancer inquiring about an open project or assigned to active project
      if (
        proj.clientId !== user.uid &&
        (proj.status === 'open' || proj.selectedFreelancerId === user.uid)
      ) {
        const tid = buildThreadId(proj.id, user.uid);
        if (!existingIds.has(tid)) {
          list.push({
            project: proj,
            freelancerId: user.uid,
            freelancerName: profile.displayName,
            counterpartLabel: `کارفرما: ${proj.clientName}`,
          });
        }
      }
    }
    return list;
  }, [user, profile, projects, projectThreads]);

  const activeProject = useMemo<ProjectItem | null>(() => {
    if (draftTarget) return draftTarget.project;
    if (!activeThread) return null;
    return projects.find((p) => p.id === activeThread.projectId) || null;
  }, [projects, activeThread, draftTarget]);

  const activeMeta = useMemo(() => {
    if (activeThread) {
      return {
        threadId: activeThread.id,
        projectId: activeThread.projectId,
        projectTitle: activeThread.projectTitle,
        clientId: activeThread.clientId,
        clientName: activeThread.clientName,
        freelancerId: activeThread.freelancerId,
        freelancerName: activeThread.freelancerName,
        phaseLabel: THREAD_PHASE_LABELS[activeThread.phase],
      };
    }
    if (draftTarget) {
      return {
        threadId: buildThreadId(draftTarget.project.id, draftTarget.freelancerId),
        projectId: draftTarget.project.id,
        projectTitle: draftTarget.project.title,
        clientId: draftTarget.project.clientId,
        clientName: draftTarget.project.clientName,
        freelancerId: draftTarget.freelancerId,
        freelancerName: draftTarget.freelancerName,
        phaseLabel:
          draftTarget.project.status === 'open'
            ? THREAD_PHASE_LABELS.pre_award
            : THREAD_PHASE_LABELS.active_work,
      };
    }
    return null;
  }, [activeThread, draftTarget]);

  // Live Firestore message subscription for the active conversation
  useEffect(() => {
    if (!user || !activeMeta) {
      setMessages([]);
      setLoadingMessages(false);
      return;
    }
    setLoadingMessages(true);
    const unsub = subscribeThreadMessages(
      activeMeta.threadId,
      activeMeta.clientId,
      activeMeta.freelancerId,
      user,
      (rows) => {
        setMessages(rows);
        setLoadingMessages(false);
      },
    );
    return () => unsub();
  }, [user, activeMeta?.threadId, activeMeta?.clientId, activeMeta?.freelancerId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user || !profile || !activeMeta) return;
    const text = draft.trim();
    if (!text) return;

    const projectRef: ProjectItem = activeProject || {
      id: activeMeta.projectId,
      clientId: activeMeta.clientId,
      clientName: activeMeta.clientName,
      title: activeMeta.projectTitle,
      category: 'web-dev',
      description: '',
      budgetMin: 0,
      budgetMax: 0,
      deadlineDays: 1,
      skills: [],
      status: activeThread?.phase === 'pre_award' ? 'open' : 'in_progress',
      proposalsCount: 0,
      selectedFreelancerId: activeMeta.freelancerId,
      selectedFreelancerName: activeMeta.freelancerName,
      agreedAmount: 0,
      deliveryNote: '',
      isPublic: true,
    };

    setSending(true);
    try {
      const createdOrUpdatedId = await sendProjectMessage({
        user,
        profile,
        project: projectRef,
        freelancerId: activeMeta.freelancerId,
        freelancerName: activeMeta.freelancerName,
        body: text,
      });
      setDraft('');
      setDraftTarget(null);
      setSelectedThreadId(createdOrUpdatedId);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ارسال پیام.', 'error');
    } finally {
      setSending(false);
    }
  };

  const handlePickNewCandidate = (candidate: NewConversationCandidate) => {
    setDraftTarget(candidate);
    setSelectedThreadId(null);
    setShowNewPicker(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            مرکز گفتگوی آنلاین کارفرما و فریلنسر
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            تمامی پیام‌ها با ثبت زمان دقیق سرور و هویت فرستنده به‌صورت زنده در پایگاه داده ذخیره می‌شوند
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewPicker((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          {showNewPicker ? (
            <>
              <X className="w-3.5 h-3.5" />
              <span>بستن فهرست پروژه‌ها</span>
            </>
          ) : (
            <>
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>شروع گفتگوی جدید</span>
            </>
          )}
        </button>
      </div>

      {/* Inline Picker to Start a New Project Chat Directly Inside WorkspaceView */}
      {showNewPicker && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="text-xs font-semibold text-slate-800">
            پروژه مورد نظر را برای شروع گفتگوی مستقیم انتخاب کنید:
          </div>
          {newChatCandidates.length === 0 ? (
            <p className="text-xs text-slate-500">
              پروژه جدیدی برای آغاز گفتگوی تازه یافت نشد؛ می‌توانید گفتگوهای فعال خود را از ستون سمت راست ادامه دهید یا در بخش پروژه‌ها یک پروژه ثبت کنید.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {newChatCandidates.map((cand) => (
                <button
                  key={`${cand.project.id}_${cand.freelancerId}`}
                  type="button"
                  onClick={() => handlePickNewCandidate(cand)}
                  className="text-right p-3.5 bg-white border border-slate-200 hover:border-blue-400 rounded-lg transition-colors cursor-pointer space-y-1"
                >
                  <div className="text-xs font-bold text-slate-900 line-clamp-1">
                    {cand.project.title}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {cand.counterpartLabel} ·{' '}
                    {cand.project.status === 'open'
                      ? THREAD_PHASE_LABELS.pre_award
                      : THREAD_PHASE_LABELS.active_work}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Split Chat Container */}
      <div className="grid grid-cols-1 lg:grid-cols-12 border border-slate-200 rounded-xl overflow-hidden bg-white min-h-[540px]">
        {/* Threads Sidebar */}
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-l border-slate-200 divide-y divide-slate-100 max-h-[540px] overflow-y-auto bg-white">
          {draftTarget && !activeThread && (
            <div className="p-4 bg-blue-50/70 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-blue-900">گفتگوی جدید</span>
                <button
                  type="button"
                  onClick={() => setDraftTarget(null)}
                  className="text-[11px] text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  انصراف
                </button>
              </div>
              <div className="text-xs font-semibold text-slate-900 truncate">
                {draftTarget.project.title}
              </div>
              <div className="text-[11px] text-slate-600">{draftTarget.counterpartLabel}</div>
            </div>
          )}

          {projectThreads.length === 0 && !draftTarget ? (
            <div className="p-6 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800">هنوز گفتگویی ثبت نشده است</p>
              <p className="text-xs text-slate-500 leading-relaxed">
                روی دکمه «شروع گفتگوی جدید» بزنید یا از صفحه جزئیات یک پروژه گفتگو را آغاز کنید.
              </p>
            </div>
          ) : (
            projectThreads.map((thread) => {
              const isSelected = !draftTarget && thread.id === selectedThreadId;
              const isViewerClient = Boolean(user && thread.clientId === user.uid);
              const counterpartName = isViewerClient
                ? thread.freelancerName
                : thread.clientName;
              const counterpartRole = isViewerClient ? 'فریلنسر' : 'کارفرما';

              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => {
                    setDraftTarget(null);
                    setSelectedThreadId(thread.id);
                  }}
                  className={`w-full text-right p-4 transition-colors cursor-pointer space-y-1.5 ${
                    isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                        {getInitials(counterpartName)}
                      </span>
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {counterpartName}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
                      {formatRelativeDate(thread.updatedAt)}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-blue-700 truncate">
                    {thread.projectTitle}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="truncate">{thread.lastMessageText || 'بدون پیام'}</span>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
                      {counterpartRole} · {formatNumber(thread.messagesCount)} پیام
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </aside>

        {/* Conversation Panel */}
        <div className="lg:col-span-8 flex flex-col">
          {!activeMeta ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-3 bg-slate-50/40">
              <p className="text-sm font-semibold text-slate-900">
                یک گفتگو را انتخاب کنید یا گفتگوی جدیدی آغاز کنید
              </p>
              <p className="text-xs text-slate-500 max-w-md leading-relaxed">
                در این بخش می‌توانید پیش از شروع قرارداد و در طول اجرای پروژه به‌صورت زنده با کارفرما یا فریلنسر هماهنگ شوید.
              </p>
            </div>
          ) : (
            <>
              {/* Active Thread Header */}
              <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white">
                <div className="space-y-0.5 min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 truncate">
                    {activeMeta.projectTitle}
                  </h3>
                  <div className="text-xs text-slate-500">
                    {activeMeta.phaseLabel} · کارفرما: {activeMeta.clientName} · فریلنسر:{' '}
                    {activeMeta.freelancerName}
                  </div>
                </div>
                {activeProject && (
                  <button
                    type="button"
                    onClick={() => onOpenProject(activeProject)}
                    className="px-3.5 py-1.5 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    مشاهده صفحه پروژه
                  </button>
                )}
              </div>

              {/* Message Stream with Sender Identification & Exact Timestamps */}
              <div className="flex-1 h-96 overflow-y-auto px-6 py-5 bg-slate-50/40 space-y-4">
                {loadingMessages ? (
                  <div className="space-y-3">
                    <div className="h-16 w-2/3 bg-slate-100 rounded-xl animate-pulse" />
                    <div className="h-16 w-1/2 mr-auto bg-slate-100 rounded-xl animate-pulse" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center space-y-2 py-8">
                    <p className="text-sm font-semibold text-slate-800">
                      آماده ارسال اولین پیام
                    </p>
                    <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
                      نیازمندی‌ها، زمان‌بندی یا سوالات خود درباره این پروژه را بنویسید تا گفتگو به‌صورت زنده ثبت شود.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = Boolean(user && msg.senderId === user.uid);
                    const roleText = msg.senderRole === 'client' ? 'کارفرما' : 'فریلنسر';

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                      >
                        {/* Sender Identification + Exact Server Timestamp */}
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 mb-1.5 px-1">
                          <span
                            className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
                              isMine
                                ? 'bg-blue-700 text-white'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {getInitials(msg.senderName)}
                          </span>
                          <span className="font-semibold text-slate-800">
                            {msg.senderName}
                            {isMine ? ' (شما)' : ''}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{roleText}</span>
                          <span aria-hidden="true">·</span>
                          <time className="tabular-nums text-slate-400">
                            {formatExactTimestamp(msg.createdAt)}
                          </time>
                        </div>

                        {/* Message Body */}
                        <div
                          className={`max-w-[85%] sm:max-w-[78%] px-4 py-3 rounded-xl text-sm leading-relaxed whitespace-pre-line ${
                            isMine
                              ? 'bg-blue-700 text-white'
                              : 'bg-white border border-slate-200 text-slate-800'
                          }`}
                        >
                          {msg.body}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSend}
                className="p-4 bg-white border-t border-slate-200 space-y-2"
              >
                <div className="flex items-end gap-3">
                  <textarea
                    rows={2}
                    maxLength={2000}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSend();
                      }
                    }}
                    placeholder="پیام خود را بنویسید... (Enter برای ارسال)"
                    className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-700 resize-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sending ? 'در حال ارسال...' : 'ارسال پیام'}</span>
                  </button>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 px-0.5">
                  <span>ارسال زنده با ثبت خودکار نام فرستنده، نقش و زمان سرور</span>
                  <span className="tabular-nums">
                    {formatNumber(draft.length)} / ۲,۰۰۰
                  </span>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
