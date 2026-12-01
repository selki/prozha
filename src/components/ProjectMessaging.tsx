import { useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { formatNumber, formatRelativeDate } from '../lib/format';
import {
  buildThreadId,
  deriveThreadPhase,
  sendProjectMessage,
  subscribeThreadMessages,
} from '../services/messaging';
import {
  THREAD_PHASE_LABELS,
  type ProjectItem,
  type ProjectThreadItem,
  type ProposalItem,
  type ThreadMessageItem,
} from '../types';

interface ConversationTarget {
  freelancerId: string;
  freelancerName: string;
  thread?: ProjectThreadItem;
}

interface ProjectMessagingPanelProps {
  project: ProjectItem;
  proposals: ProposalItem[];
  focusedFreelancerId?: string | null;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const PRE_AWARD_PROMPTS = [
  'سلام، درباره جزئیات فنی و خروجی‌های نهایی پروژه چند سوال داشتم.',
  'آیا فایل راهنما، طراحی اولیه یا نمونه مشابهی برای بررسی در اختیار دارید؟',
  'زمان‌بندی مراحل تحویل و پرداخت امن را به چه صورت ترجیح می‌دهید؟',
];

const ACTIVE_WORK_PROMPTS = [
  'گزارش پیشرفت مرحله فعلی آماده است؛ لطفاً موارد زیر را بررسی کنید:',
  'برای ادامه کار به دسترسی یا تایید مورد زیر نیاز دارم:',
  'نسخه پیش‌نمایش آماده بازبینی است. در صورت تایید، تحویل نهایی را ثبت می‌کنم.',
];

export function ProjectMessagingPanel({
  project,
  proposals,
  focusedFreelancerId,
  onNotify,
}: ProjectMessagingPanelProps) {
  const { user, profile, projectThreads, signInWithGoogle } = useMarketplace();

  const isClient = Boolean(user && project.clientId === user.uid);
  const phase = deriveThreadPhase(project);
  const isLockedToAssigned =
    project.status !== 'open' && Boolean(project.selectedFreelancerId);

  const projectSpecificThreads = useMemo(
    () => projectThreads.filter((t) => t.projectId === project.id),
    [projectThreads, project.id],
  );

  // Build available 1-on-1 targets for the project owner or the current freelancer
  const targets = useMemo<ConversationTarget[]>(() => {
    if (!user || !profile) return [];

    if (isClient) {
      const map = new Map<string, ConversationTarget>();
      if (project.selectedFreelancerId) {
        map.set(project.selectedFreelancerId, {
          freelancerId: project.selectedFreelancerId,
          freelancerName: project.selectedFreelancerName || 'فریلنسر برگزیده',
        });
      }
      for (const t of projectSpecificThreads) {
        map.set(t.freelancerId, {
          freelancerId: t.freelancerId,
          freelancerName: t.freelancerName,
          thread: t,
        });
      }
      for (const p of proposals) {
        if (!map.has(p.freelancerId)) {
          map.set(p.freelancerId, {
            freelancerId: p.freelancerId,
            freelancerName: p.freelancerName,
          });
        }
      }
      return Array.from(map.values());
    }

    // Current user is a freelancer
    if (isLockedToAssigned && project.selectedFreelancerId !== user.uid) {
      return [];
    }
    const ownThread = projectSpecificThreads.find((t) => t.freelancerId === user.uid);
    return [
      {
        freelancerId: user.uid,
        freelancerName: profile.displayName,
        thread: ownThread,
      },
    ];
  }, [user, profile, isClient, project, projectSpecificThreads, proposals, isLockedToAssigned]);

  const [activeFreelancerId, setActiveFreelancerId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ThreadMessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Sync active target with external focus or first available target
  useEffect(() => {
    if (focusedFreelancerId && targets.some((t) => t.freelancerId === focusedFreelancerId)) {
      setActiveFreelancerId(focusedFreelancerId);
      return;
    }
    if (activeFreelancerId && targets.some((t) => t.freelancerId === activeFreelancerId)) {
      return;
    }
    setActiveFreelancerId(targets[0]?.freelancerId || null);
  }, [focusedFreelancerId, targets, activeFreelancerId]);

  const activeTarget = useMemo(
    () => targets.find((t) => t.freelancerId === activeFreelancerId) || null,
    [targets, activeFreelancerId],
  );

  // Real-time Firestore listener on active thread messages
  useEffect(() => {
    if (!user || !activeTarget || project.isLocalPreview) {
      setMessages([]);
      setLoadingMessages(false);
      return;
    }
    const threadId = buildThreadId(project.id, activeTarget.freelancerId);
    setLoadingMessages(true);
    const unsub = subscribeThreadMessages(
      threadId,
      project.clientId,
      activeTarget.freelancerId,
      user,
      (rows) => {
        setMessages(rows);
        setLoadingMessages(false);
      },
    );
    return () => unsub();
  }, [user, activeTarget, project.id, project.clientId, project.isLocalPreview]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user || !profile || !activeTarget) return;
    if (project.isLocalPreview) {
      onNotify(
        'این پروژه در حالت پیش‌نمایش است. پس از همگام‌سازی یا روی پروژه‌های ثبت‌شده در پایگاه داده پیام ارسال کنید.',
        'error',
      );
      return;
    }
    const text = draft.trim();
    if (!text) return;

    setSending(true);
    try {
      await sendProjectMessage({
        user,
        profile,
        project,
        freelancerId: activeTarget.freelancerId,
        freelancerName: activeTarget.freelancerName,
        body: text,
      });
      setDraft('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ارسال پیام.', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const quickPrompts = phase === 'pre_award' ? PRE_AWARD_PROMPTS : ACTIVE_WORK_PROMPTS;

  return (
    <section
      id="project-messaging-panel"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Panel Header */}
      <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-base font-bold text-slate-900">
              گفتگوی زنده کارفرما و فریلنسر
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            {THREAD_PHASE_LABELS[phase]} · بررسی دقیق نیازمندی‌ها، فایل‌ها و مراحل اجرای پروژه
          </p>
        </div>

        {activeTarget && (
          <div className="text-xs text-slate-600 shrink-0">
            طرف گفتگو:{' '}
            <span className="font-semibold text-slate-900">
              {isClient ? activeTarget.freelancerName : project.clientName}
            </span>
          </div>
        )}
      </div>

      {!user ? (
        <div className="p-8 text-center space-y-3">
          <p className="text-sm text-slate-600">
            برای گفتگو با کارفرما درباره جزئیات و نیازمندی‌های این پروژه، وارد حساب کاربری خود شوید.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
          >
            ورود با گوگل و شروع گفتگو
          </button>
        </div>
      ) : isLockedToAssigned && !isClient && project.selectedFreelancerId !== user.uid ? (
        <div className="p-8 text-center text-sm text-slate-500">
          این پروژه به مجری انتخاب‌شده واگذار شده است و اتاق گفتگو صرفاً در دسترس کارفرما و فریلنسر مجری قرار دارد.
        </div>
      ) : targets.length === 0 ? (
        <div className="p-8 text-center space-y-2">
          <p className="text-sm font-medium text-slate-800">
            هنوز گفتگویی از سوی فریلنسرها روی این پروژه آغاز نشده است
          </p>
          <p className="text-xs text-slate-500">
            پس از دریافت پیشنهاد یا پیام از فریلنسرها، می‌توانید به‌صورت زنده با هر متخصص جداگانه گفتگو کنید.
          </p>
        </div>
      ) : (
        <div>
          {/* Thread Selector Bar for Project Owner with multiple freelancers */}
          {isClient && targets.length > 1 && (
            <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2 overflow-x-auto">
              <span className="text-xs text-slate-500 whitespace-nowrap shrink-0 ml-1">
                گفتگوها:
              </span>
              {targets.map((target) => {
                const isSelected = target.freelancerId === activeTarget?.freelancerId;
                const count = target.thread?.messagesCount || 0;
                return (
                  <button
                    key={target.freelancerId}
                    type="button"
                    onClick={() => setActiveFreelancerId(target.freelancerId)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {target.freelancerName}
                    {count > 0 ? ` (${formatNumber(count)})` : ''}
                  </button>
                );
              })}
            </div>
          )}

          {/* Live Message Stream */}
          <div className="h-80 overflow-y-auto px-6 py-5 bg-slate-50/40 space-y-4">
            {loadingMessages ? (
              <div className="space-y-3">
                <div className="h-14 w-2/3 bg-slate-100 rounded-lg animate-pulse" />
                <div className="h-14 w-1/2 mr-auto bg-slate-100 rounded-lg animate-pulse" />
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-6">
                <p className="text-sm font-semibold text-slate-800">
                  {phase === 'pre_award'
                    ? 'شروع گفتگوی پیش از قرارداد'
                    : 'اتاق کار پروژه آماده هماهنگی است'}
                </p>
                <p className="text-xs text-slate-500 max-w-md leading-relaxed">
                  {phase === 'pre_award'
                    ? 'پیش از ارسال یا تایید نهایی پیشنهاد، تمام سوالات فنی، نیازمندی‌ها و جزئیات تحویل را به‌صورت زنده مطرح کنید.'
                    : 'تمام هماهنگی‌های حین اجرا، گزارش مراحل پیشرفت و جزئیات تحویل را در این گفتگو ثبت کنید.'}
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderId === user.uid;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                  >
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 mb-1 px-1">
                      <span className="font-semibold text-slate-700">{msg.senderName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{msg.senderRole === 'client' ? 'کارفرما' : 'فریلنسر'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeDate(msg.createdAt)}</span>
                    </div>
                    <div
                      className={`max-w-[85%] sm:max-w-[75%] px-4 py-3 rounded-xl text-sm leading-relaxed whitespace-pre-line ${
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

          {/* Requirement Quick-Start Prompts */}
          {messages.length === 0 && (
            <div className="px-6 py-2.5 bg-white border-t border-slate-100 flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-slate-400 ml-1">شروع سریع:</span>
              {quickPrompts.map((promptText, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setDraft(promptText)}
                  className="text-xs text-slate-600 hover:text-blue-700 border border-slate-200 hover:border-blue-200 px-2.5 py-1 rounded-md transition-colors text-right cursor-pointer"
                >
                  {promptText}
                </button>
              ))}
            </div>
          )}

          {/* Message Composer */}
          <form
            onSubmit={handleSend}
            className="p-4 bg-white border-t border-slate-200 flex items-end gap-3"
          >
            <textarea
              rows={2}
              maxLength={2000}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="پیام خود را بنویسید... (Enter برای ارسال، Shift+Enter برای خط جدید)"
              className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-700 resize-none"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sending ? 'ارسال...' : 'ارسال پیام'}</span>
            </button>
          </form>
        </div>
      )}
    </section>
  );
}

interface WorkspaceInboxProps {
  onOpenProject: (project: ProjectItem) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function WorkspaceInbox({ onOpenProject, onNotify }: WorkspaceInboxProps) {
  const { user, profile, projects, projectThreads } = useMarketplace();
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ThreadMessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!selectedThreadId && projectThreads.length > 0) {
      setSelectedThreadId(projectThreads[0].id);
    }
  }, [projectThreads, selectedThreadId]);

  const activeThread = useMemo(
    () => projectThreads.find((t) => t.id === selectedThreadId) || null,
    [projectThreads, selectedThreadId],
  );

  const activeProject = useMemo(
    () => (activeThread ? projects.find((p) => p.id === activeThread.projectId) || null : null),
    [projects, activeThread],
  );

  useEffect(() => {
    if (!user || !activeThread) {
      setMessages([]);
      return;
    }
    setLoadingMessages(true);
    const unsub = subscribeThreadMessages(
      activeThread.id,
      activeThread.clientId,
      activeThread.freelancerId,
      user,
      (rows) => {
        setMessages(rows);
        setLoadingMessages(false);
      },
    );
    return () => unsub();
  }, [user, activeThread]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user || !profile || !activeThread) return;
    const text = draft.trim();
    if (!text) return;

    const projectRef: ProjectItem = activeProject || {
      id: activeThread.projectId,
      clientId: activeThread.clientId,
      clientName: activeThread.clientName,
      title: activeThread.projectTitle,
      category: 'web-dev',
      description: '',
      budgetMin: 0,
      budgetMax: 0,
      deadlineDays: 1,
      skills: [],
      status: activeThread.phase === 'pre_award' ? 'open' : 'in_progress',
      proposalsCount: 0,
      selectedFreelancerId: activeThread.freelancerId,
      selectedFreelancerName: activeThread.freelancerName,
      agreedAmount: 0,
      deliveryNote: '',
      isPublic: true,
    };

    setSending(true);
    try {
      await sendProjectMessage({
        user,
        profile,
        project: projectRef,
        freelancerId: activeThread.freelancerId,
        freelancerName: activeThread.freelancerName,
        body: text,
      });
      setDraft('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ارسال پیام.', 'error');
    } finally {
      setSending(false);
    }
  };

  if (projectThreads.length === 0) {
    return (
      <div className="border border-slate-200 rounded-xl p-10 text-center space-y-2 bg-white">
        <p className="text-sm font-semibold text-slate-900">
          هنوز گفتگویی در پروژه‌ها ثبت نشده است
        </p>
        <p className="text-xs text-slate-500">
          با ورود به صفحه جزئیات هر پروژه می‌توانید مستقیماً با کارفرما یا فریلنسر درباره نیازمندی‌ها گفتگو کنید.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 border border-slate-200 rounded-xl overflow-hidden bg-white min-h-[520px]">
      {/* Thread List Sidebar */}
      <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-l border-slate-200 divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
        {projectThreads.map((thread) => {
          const isSelected = thread.id === activeThread?.id;
          const counterpartName =
            user && thread.clientId === user.uid ? thread.freelancerName : thread.clientName;
          const counterpartRole =
            user && thread.clientId === user.uid ? 'فریلنسر' : 'کارفرما';

          return (
            <button
              key={thread.id}
              type="button"
              onClick={() => setSelectedThreadId(thread.id)}
              className={`w-full text-right p-4 transition-colors cursor-pointer space-y-1.5 ${
                isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-900 truncate">
                  {counterpartName}
                </span>
                <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                  {formatRelativeDate(thread.updatedAt)}
                </span>
              </div>
              <div className="text-xs font-medium text-blue-700 truncate">
                {thread.projectTitle}
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="truncate">{thread.lastMessageText || 'بدون پیام'}</span>
                <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                  {counterpartRole} · {THREAD_PHASE_LABELS[thread.phase]}
                </span>
              </div>
            </button>
          );
        })}
      </aside>

      {/* Active Thread Conversation */}
      <div className="lg:col-span-8 flex flex-col">
        {activeThread ? (
          <>
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <h3 className="text-sm font-bold text-slate-900 truncate">
                  {activeThread.projectTitle}
                </h3>
                <div className="text-xs text-slate-500">
                  {THREAD_PHASE_LABELS[activeThread.phase]} · کارفرما: {activeThread.clientName} ·
                  فریلنسر: {activeThread.freelancerName}
                </div>
              </div>
              {activeProject && (
                <button
                  type="button"
                  onClick={() => onOpenProject(activeProject)}
                  className="px-3.5 py-1.5 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  مشاهده پروژه
                </button>
              )}
            </div>

            <div className="flex-1 h-80 overflow-y-auto px-6 py-5 bg-slate-50/40 space-y-4">
              {loadingMessages ? (
                <div className="space-y-3">
                  <div className="h-14 w-2/3 bg-slate-100 rounded-lg animate-pulse" />
                  <div className="h-14 w-1/2 mr-auto bg-slate-100 rounded-lg animate-pulse" />
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = user && msg.senderId === user.uid;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                    >
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mb-1 px-1">
                        <span className="font-semibold text-slate-700">{msg.senderName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{msg.senderRole === 'client' ? 'کارفرما' : 'فریلنسر'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeDate(msg.createdAt)}</span>
                      </div>
                      <div
                        className={`max-w-[85%] px-4 py-3 rounded-xl text-sm leading-relaxed whitespace-pre-line ${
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

            <form
              onSubmit={handleSend}
              className="p-4 bg-white border-t border-slate-200 flex items-end gap-3"
            >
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
                placeholder="پاسخ خود را بنویسید..."
                className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-700 resize-none"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sending ? 'ارسال...' : 'ارسال'}</span>
              </button>
            </form>
          </>
        ) : null}
      </div>
    </div>
  );
}
