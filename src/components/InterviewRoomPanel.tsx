import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  FileText,
  Lock,
  MessageSquare,
  Plus,
  Send,
  Video,
  VideoOff,
} from 'lucide-react';
import { useMarketplace } from '../context/AuthContext';
import { formatNumber, formatRelativeDate } from '../lib/format';
import {
  emitUserNotification,
  sendInterviewRoomMessage,
  subscribeInterviewRoomMessages,
} from '../services/notifications';
import { createInterviewRoom, updateInterviewRoom } from '../services/phase2';
import {
  INTERVIEW_STATUS_LABELS,
  type InterviewMessageItem,
  type InterviewRoomStatus,
  type ProjectItem,
} from '../types';

interface InterviewRoomPanelProps {
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onOpenProject?: (project: ProjectItem) => void;
}

interface CounterpartOption {
  uid: string;
  name: string;
  projectId: string;
  projectTitle: string;
  role: 'client' | 'freelancer';
}

export function InterviewRoomPanel({
  onNotify,
  onOpenProject,
}: InterviewRoomPanelProps) {
  const { user, profile, isAdmin, projects, projectThreads, myInterviewRooms } = useMarketplace();

  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [inVideoCall, setInVideoCall] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create room form state
  const [selectedPairKey, setSelectedPairKey] = useState('');
  const [scheduledAtText, setScheduledAtText] = useState('فردا ساعت ۱۶:۰۰ به وقت تهران');
  const [durationMinutes, setDurationMinutes] = useState('30');
  const [agendaInput, setAgendaInput] = useState(
    'بررسی نیازمندی‌های فنی، زمان‌بندی مایلستون‌ها و پرسش و پاسخ پیش از شروع قرارداد',
  );
  const [creating, setCreating] = useState(false);

  // Active room agenda/notes editor & live text chat
  const [notesDraft, setNotesDraft] = useState('');
  const [agendaDraft, setAgendaDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [roomMessages, setRoomMessages] = useState<InterviewMessageItem[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const counterpartOptions = useMemo<CounterpartOption[]>(() => {
    if (!user) return [];
    const map = new Map<string, CounterpartOption>();

    for (const thread of projectThreads) {
      if (thread.clientId === user.uid && thread.freelancerId !== user.uid) {
        const key = `${thread.projectId}__${thread.freelancerId}`;
        map.set(key, {
          uid: thread.freelancerId,
          name: thread.freelancerName,
          projectId: thread.projectId,
          projectTitle: thread.projectTitle,
          role: 'freelancer',
        });
      } else if (thread.freelancerId === user.uid && thread.clientId !== user.uid) {
        const key = `${thread.projectId}__${thread.clientId}`;
        map.set(key, {
          uid: thread.clientId,
          name: thread.clientName,
          projectId: thread.projectId,
          projectTitle: thread.projectTitle,
          role: 'client',
        });
      }
    }

    for (const proj of projects) {
      if (proj.clientId === user.uid && proj.selectedFreelancerId && proj.selectedFreelancerId !== user.uid) {
        const key = `${proj.id}__${proj.selectedFreelancerId}`;
        if (!map.has(key)) {
          map.set(key, {
            uid: proj.selectedFreelancerId,
            name: proj.selectedFreelancerName || 'فریلنسر پروژه',
            projectId: proj.id,
            projectTitle: proj.title,
            role: 'freelancer',
          });
        }
      } else if (proj.selectedFreelancerId === user.uid && proj.clientId !== user.uid) {
        const key = `${proj.id}__${proj.clientId}`;
        if (!map.has(key)) {
          map.set(key, {
            uid: proj.clientId,
            name: proj.clientName,
            projectId: proj.id,
            projectTitle: proj.title,
            role: 'client',
          });
        }
      }
    }

    return Array.from(map.values());
  }, [projects, projectThreads, user]);

  useEffect(() => {
    if (counterpartOptions.length > 0 && !selectedPairKey) {
      const first = counterpartOptions[0];
      setSelectedPairKey(`${first.projectId}__${first.uid}`);
    }
  }, [counterpartOptions, selectedPairKey]);

  useEffect(() => {
    if (myInterviewRooms.length > 0) {
      if (!selectedRoomId || !myInterviewRooms.some((r) => r.id === selectedRoomId)) {
        setSelectedRoomId(myInterviewRooms[0].id);
      }
    } else {
      setSelectedRoomId(null);
      setInVideoCall(false);
    }
  }, [myInterviewRooms, selectedRoomId]);

  const activeRoom = useMemo(
    () => myInterviewRooms.find((r) => r.id === selectedRoomId) || null,
    [myInterviewRooms, selectedRoomId],
  );

  useEffect(() => {
    if (activeRoom) {
      setNotesDraft(activeRoom.notes || '');
      setAgendaDraft(activeRoom.agenda || '');
    }
  }, [activeRoom?.id, activeRoom?.notes, activeRoom?.agenda]);

  useEffect(() => {
    if (!activeRoom || !user) {
      setRoomMessages([]);
      return;
    }
    const unsub = subscribeInterviewRoomMessages(activeRoom, user, isAdmin, (msgs) => {
      setRoomMessages(msgs);
    });
    return () => unsub();
  }, [activeRoom, user, isAdmin]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [roomMessages.length]);

  if (!user || !profile) return null;

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const pair = counterpartOptions.find((o) => `${o.projectId}__${o.uid}` === selectedPairKey);
    if (!pair) {
      onNotify(
        'ابتدا در صفحه جزئیات یک پروژه با فریلنسر یا کارفرما گفتگو آغاز کنید یا از دکمه «رزرو اتاق مصاحبه» روی پیشنهادها استفاده کنید.',
        'error',
      );
      return;
    }

    setCreating(true);
    try {
      const isUserClient = pair.role === 'freelancer';
      const newRoomId = await createInterviewRoom({
        projectId: pair.projectId,
        projectTitle: pair.projectTitle,
        clientId: isUserClient ? user.uid : pair.uid,
        clientName: isUserClient ? profile.displayName : pair.name,
        freelancerId: isUserClient ? pair.uid : user.uid,
        freelancerName: isUserClient ? pair.name : profile.displayName,
        scheduledAtText,
        durationMinutes: Number(durationMinutes),
        agenda: agendaInput,
      });
      setSelectedRoomId(newRoomId);
      setShowCreateForm(false);
      onNotify('اتاق کنفرانس خصوصی مصاحبه ایجاد شد و فقط برای شما و طرف مقابل قابل دسترسی است.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ایجاد اتاق مصاحبه.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateStatus = async (status: InterviewRoomStatus) => {
    if (!activeRoom) return;
    setUpdatingStatus(true);
    try {
      await updateInterviewRoom(activeRoom.id, { status });
      const recipientId =
        activeRoom.clientId === user.uid ? activeRoom.freelancerId : activeRoom.clientId;
      void emitUserNotification({
        recipientId,
        senderName: profile.displayName,
        category: 'conference_message',
        title: `تغییر وضعیت اتاق کنفرانس: ${activeRoom.projectTitle}`,
        body: `${profile.displayName} وضعیت جلسه مصاحبه را به «${INTERVIEW_STATUS_LABELS[status]}» تغییر داد.`,
        refId: activeRoom.id,
        targetView: 'workspace',
        targetTab: 'interviews',
      });
      if (status === 'completed' || status === 'cancelled') {
        setInVideoCall(false);
      }
      onNotify(`وضعیت اتاق مصاحبه به «${INTERVIEW_STATUS_LABELS[status]}» تغییر یافت.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در تغییر وضعیت اتاق.', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSendRoomMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || !chatDraft.trim()) return;
    setSendingChat(true);
    try {
      await sendInterviewRoomMessage(user, profile, activeRoom, chatDraft);
      setChatDraft('');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'خطا در ارسال پیام اتاق کنفرانس.',
        'error',
      );
    } finally {
      setSendingChat(false);
    }
  };

  const handleSaveNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom) return;
    setSavingNotes(true);
    try {
      await updateInterviewRoom(activeRoom.id, {
        agenda: agendaDraft,
        notes: notesDraft,
      });
      onNotify('دستور جلسه و صورت‌جلسه مصاحبه در پایگاه داده ذخیره شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره صورت‌جلسه.', 'error');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleCopyInvite = async (roomSlug: string, roomId: string) => {
    const url = `https://meet.jit.si/${encodeURIComponent(roomSlug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(roomId);
      onNotify('لینک اختصاصی اتاق ویدیویی در حافظه کپی شد.');
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === roomId ? null : cur));
      }, 2500);
    } catch {
      onNotify('امکان کپی خودکار نبود؛ می‌توانید مستقیماً داخل همین صفحه وارد اتاق شوید.', 'error');
    }
  };

  const activeJitsiUrl = activeRoom
    ? `https://meet.jit.si/${encodeURIComponent(activeRoom.roomSlug)}#config.prejoinPageEnabled=false&config.startWithAudioMuted=false&userInfo.displayName=${encodeURIComponent(profile.displayName || 'Prozhalinx User')}`
    : '';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
            <Lock className="w-3.5 h-3.5" />
            <span>اتاق کنفرانس خصوصی کارفرما و فریلنسر</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            مصاحبه ویدیویی امن و صورت‌جلسه مشترک پیش از قرارداد
          </h2>
          <p className="text-xs text-slate-600">
            هر اتاق فقط با شناسه کارفرما و فریلنسر همان پروژه قابل مشاهده است و امکان تماس ویدیویی مستقیم و ثبت توافقات جلسه را فراهم می‌کند.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{showCreateForm ? 'بستن فرم رزرو' : 'ایجاد اتاق مصاحبه جدید'}</span>
        </button>
      </div>

      {/* Create Room Inline Drawer */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateRoom}
          className="bg-white border border-blue-200 rounded-xl p-6 space-y-4"
        >
          <h3 className="text-sm font-bold text-slate-900">زمان‌بندی اتاق مصاحبه خصوصی</h3>

          {counterpartOptions.length === 0 ? (
            <p className="text-xs text-slate-600 leading-relaxed">
              برای ایجاد اتاق مصاحبه، ابتدا روی یکی از پروژه‌ها گفتگو را آغاز کنید یا از بخش «پیشنهادهای دریافتی» روی یک پیشنهاد، دکمه «رزرو اتاق مصاحبه» را بزنید.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    پروژه و طرف مقابل مصاحبه
                  </label>
                  <select
                    value={selectedPairKey}
                    onChange={(e) => setSelectedPairKey(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  >
                    {counterpartOptions.map((opt) => (
                      <option
                        key={`${opt.projectId}__${opt.uid}`}
                        value={`${opt.projectId}__${opt.uid}`}
                      >
                        {opt.name} ({opt.role === 'freelancer' ? 'فریلنسر' : 'کارفرما'}) —{' '}
                        {opt.projectTitle}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    مدت زمان جلسه (دقیقه)
                  </label>
                  <select
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  >
                    <option value="15">۱۵ دقیقه (معارفه سریع)</option>
                    <option value="30">۳۰ دقیقه (مصاحبه استاندارد)</option>
                    <option value="45">۴۵ دقیقه (مصاحبه فنی)</option>
                    <option value="60">۶۰ دقیقه (بررسی کامل معماری)</option>
                    <option value="90">۹۰ دقیقه (جلسه جامع پروژه)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    زمان پیشنهادی برگزاری
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={80}
                    value={scheduledAtText}
                    onChange={(e) => setScheduledAtText(e.target.value)}
                    placeholder="مثلاً: سه‌شنبه ساعت ۱۷:۰۰"
                    className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    دستور جلسه و محورهای مصاحبه
                  </label>
                  <input
                    type="text"
                    maxLength={1000}
                    value={agendaInput}
                    onChange={(e) => setAgendaInput(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {creating ? 'در حال ایجاد اتاق...' : 'ثبت و ایجاد اتاق خصوصی'}
                </button>
              </div>
            </>
          )}
        </form>
      )}

      {/* Rooms Split View */}
      {myInterviewRooms.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <Video className="w-8 h-8 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-900">
            هنوز اتاق مصاحبه‌ای برای شما ثبت نشده است
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            کارفرمایان می‌توانند از صفحه جزئیات پروژه و روی هر پیشنهاد فریلنسر، دکمه «رزرو اتاق مصاحبه» را بزنند تا یک اتاق کنفرانس خصوصی برای گفتگوی ویدیویی ساخته شود.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Room Selector Sidebar */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 text-xs font-semibold text-slate-600">
              اتاق‌های مصاحبه شما ({formatNumber(myInterviewRooms.length)})
            </div>
            {myInterviewRooms.map((room) => {
              const isSelected = room.id === activeRoom?.id;
              const isClient = room.clientId === user.uid;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => {
                    setSelectedRoomId(room.id);
                    setInVideoCall(false);
                  }}
                  className={`w-full text-right p-4 transition-colors cursor-pointer space-y-1.5 ${
                    isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>
                      {isClient
                        ? `فریلنسر: ${room.freelancerName}`
                        : `کارفرما: ${room.clientName}`}
                    </span>
                    <span
                      className={`font-semibold ${
                        room.status === 'live'
                          ? 'text-emerald-700'
                          : room.status === 'cancelled'
                            ? 'text-red-700'
                            : 'text-blue-700'
                      }`}
                    >
                      {INTERVIEW_STATUS_LABELS[room.status]}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 line-clamp-1">
                    {room.projectTitle}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {room.scheduledAtText}
                    </span>
                    <span className="tabular-nums">{formatNumber(room.durationMinutes)} دقیقه</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Interview Room Console */}
          {activeRoom && (
            <div className="lg:col-span-8 space-y-5">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>کارفرما: {activeRoom.clientName}</span>
                      <span aria-hidden="true">·</span>
                      <span>فریلنسر: {activeRoom.freelancerName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeDate(activeRoom.createdAt)}</span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900">
                      {activeRoom.projectTitle}
                    </h3>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
                      <span>زمان جلسه: {activeRoom.scheduledAtText}</span>
                      <span aria-hidden="true">·</span>
                      <span>مدت: {formatNumber(activeRoom.durationMinutes)} دقیقه</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-blue-700">
                        وضعیت: {INTERVIEW_STATUS_LABELS[activeRoom.status]}
                      </span>
                    </div>
                  </div>

                  {onOpenProject && (
                    <button
                      type="button"
                      onClick={() => {
                        const proj = projects.find((p) => p.id === activeRoom.projectId);
                        if (proj) onOpenProject(proj);
                      }}
                      className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      مشاهده صفحه پروژه
                    </button>
                  )}
                </div>

                {/* Call Controls & Lifecycle */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {activeRoom.status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = !inVideoCall;
                          setInVideoCall(next);
                          if (next && activeRoom.status === 'scheduled') {
                            void handleUpdateStatus('live');
                          }
                        }}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                          inVideoCall
                            ? 'bg-red-700 hover:bg-red-800 text-white'
                            : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                        }`}
                      >
                        {inVideoCall ? (
                          <>
                            <VideoOff className="w-4 h-4" />
                            <span>خروج از تماس ویدیویی</span>
                          </>
                        ) : (
                          <>
                            <Video className="w-4 h-4" />
                            <span>ورود به اتاق ویدیویی خصوصی</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleCopyInvite(activeRoom.roomSlug, activeRoom.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                    >
                      {copiedId === activeRoom.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>کپی لینک اتاق</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {activeRoom.status !== 'completed' && activeRoom.status !== 'cancelled' && (
                      <button
                        type="button"
                        disabled={updatingStatus}
                        onClick={() => void handleUpdateStatus('completed')}
                        className="px-3 py-2 text-xs font-semibold text-emerald-700 border border-emerald-200 hover:bg-emerald-50 rounded-lg cursor-pointer"
                      >
                        ثبت اتمام جلسه
                      </button>
                    )}
                    {activeRoom.status === 'scheduled' && (
                      <button
                        type="button"
                        disabled={updatingStatus}
                        onClick={() => void handleUpdateStatus('cancelled')}
                        className="px-3 py-2 text-xs font-semibold text-red-700 border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        لغو جلسه
                      </button>
                    )}
                  </div>
                </div>

                {/* Embedded Private Jitsi WebRTC Conference Frame */}
                {inVideoCall && (
                  <div className="rounded-xl overflow-hidden border border-slate-300 bg-slate-950">
                    <div className="px-4 py-2 bg-slate-900 text-slate-200 text-[11px] flex items-center justify-between">
                      <span>اتاق ویدیویی رمزنگاری‌شده WebRTC · شناسه خصوصی جلسه</span>
                      <span className="font-mono text-slate-400" dir="ltr">
                        {activeRoom.roomSlug}
                      </span>
                    </div>
                    <iframe
                      title={`اتاق مصاحبه ${activeRoom.projectTitle}`}
                      src={activeJitsiUrl}
                      allow="camera; microphone; fullscreen; display-capture; autoplay"
                      className="w-full h-[460px] border-0"
                    />
                  </div>
                )}

                {/* Real-Time Conference Room Text Chat */}
                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <MessageSquare className="w-4 h-4 text-emerald-700" />
                      <span>گفتگوی متنی زنده اتاق کنفرانس</span>
                    </div>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {formatNumber(roomMessages.length)} پیام · اطلاع‌رسانی آنی به طرف مقابل
                    </span>
                  </div>

                  <div className="border border-slate-200 rounded-xl bg-slate-50/70 p-3.5 max-h-64 overflow-y-auto space-y-2.5">
                    {roomMessages.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-500">
                        هنوز پیامی در این اتاق کنفرانس ارسال نشده است. با ارسال پیام، اعلان آنی برای طرف مقابل ارسال می‌شود.
                      </div>
                    ) : (
                      roomMessages.map((msg) => {
                        const isMine = msg.senderId === user.uid;
                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                          >
                            <div
                              className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed space-y-1 ${
                                isMine
                                  ? 'bg-blue-700 text-white'
                                  : 'bg-white border border-slate-200 text-slate-800'
                              }`}
                            >
                              <div
                                className={`flex items-center justify-between gap-3 text-[10px] ${
                                  isMine ? 'text-blue-100' : 'text-slate-400'
                                }`}
                              >
                                <span className="font-semibold">{msg.senderName}</span>
                                <span>{formatRelativeDate(msg.createdAt)}</span>
                              </div>
                              <p className="whitespace-pre-line">{msg.body}</p>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  <form onSubmit={handleSendRoomMessage} className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={1500}
                      value={chatDraft}
                      onChange={(e) => setChatDraft(e.target.value)}
                      placeholder="پیام خود را برای ارسال در اتاق کنفرانس بنویسید..."
                      className="flex-1 px-3.5 py-2.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700 bg-white"
                    />
                    <button
                      type="submit"
                      disabled={sendingChat || !chatDraft.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{sendingChat ? 'در حال ارسال...' : 'ارسال پیام'}</span>
                    </button>
                  </form>
                </div>

                {/* Shared Agenda & Meeting Notes */}
                <form onSubmit={handleSaveNotes} className="space-y-4 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <FileText className="w-4 h-4 text-blue-700" />
                    <span>دستور جلسه و صورت‌جلسه مشترک مصاحبه</span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      محورهای گفتگو (دستور جلسه)
                    </label>
                    <input
                      type="text"
                      maxLength={1000}
                      value={agendaDraft}
                      onChange={(e) => setAgendaDraft(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      جمع‌بندی توافقات، نکات فنی و شرایط تحویل
                    </label>
                    <textarea
                      rows={4}
                      maxLength={2000}
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      placeholder="نکات کلیدی مصاحبه، توافق درباره مراحل پرداخت امن، تکنولوژی‌ها و زمان‌بندی را اینجا ثبت کنید..."
                      className="w-full px-3.5 py-2.5 text-xs leading-6 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingNotes}
                      className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      {savingNotes ? 'در حال ذخیره...' : 'ذخیره صورت‌جلسه مصاحبه'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
