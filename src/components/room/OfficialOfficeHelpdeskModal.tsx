import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Send,
  Shield,
  CheckCircle2,
  Sparkles,
  HelpCircle,
  AlertTriangle,
  MessageSquare,
  Crown,
  Headphones,
  CreditCard,
  Lock,
} from 'lucide-react';
import { User } from '../../types';
import { OFFICIAL_HELPDESK_TOPICS, HelpdeskTopic } from '../../data/officialOfficeData';
import { soundEngine } from '../../utils/soundEffects';

interface OfficialOfficeHelpdeskModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User;
  onSubmitQuestion: (topic: HelpdeskTopic, questionText: string) => void;
}

export const OfficialOfficeHelpdeskModal: React.FC<OfficialOfficeHelpdeskModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onSubmitQuestion,
}) => {
  const [selectedTopicId, setSelectedTopicId] = useState<string>(OFFICIAL_HELPDESK_TOPICS[0].id);
  const [customQuestion, setCustomQuestion] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submittedTicket, setSubmittedTicket] = useState<{
    id: string;
    topic: HelpdeskTopic;
    question: string;
  } | null>(null);

  if (!isOpen) return null;

  const activeTopic = OFFICIAL_HELPDESK_TOPICS.find((t) => t.id === selectedTopicId) || OFFICIAL_HELPDESK_TOPICS[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const textToSubmit = customQuestion.trim() || activeTopic.title;

    setIsSubmitting(true);
    soundEngine.playSuccess();

    const ticketId = `CZ-${Math.floor(100000 + Math.random() * 900000)}`;
    onSubmitQuestion(activeTopic, textToSubmit);

    setTimeout(() => {
      setIsSubmitting(false);
      setSubmittedTicket({
        id: ticketId,
        topic: activeTopic,
        question: textToSubmit,
      });
    }, 400);
  };

  const handleReset = () => {
    setSubmittedTicket(null);
    setCustomQuestion('');
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/45 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-lg bg-white border border-[#E2E8F0] rounded-3xl shadow-[0_20px_50px_rgba(15,23,42,0.18)] text-[#0F172A] overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-[#E2E8F0] bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#6366F1] to-[#8B5CF6] flex items-center justify-center text-white shadow-md">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center space-x-1.5">
                  <h3 className="text-base font-black text-[#0F172A] tracking-tight">
                    Chatzo Official Helpdesk
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 text-[#D97706] border border-amber-200 text-[9px] font-black uppercase">
                    10 Admins Live
                  </span>
                </div>
                <p className="text-[11px] text-[#64748B] font-medium">
                  Submit your problem directly to the 10 Official Admins on stage
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                handleReset();
              }}
              className="w-8 h-8 rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] flex items-center justify-center transition active:scale-95 cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>

          {/* Modal Content */}
          <div className="p-4 sm:p-5 overflow-y-auto space-y-4 bg-white">
            {submittedTicket ? (
              /* Success View */
              <div className="py-6 text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-3xl bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center text-[#10B981] shadow-sm">
                  <CheckCircle2 className="w-8 h-8 stroke-[2.5]" />
                </div>

                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#EEF2FF] text-[#4F46E5] border border-indigo-200">
                    TICKET DISPATCHED • {submittedTicket.id}
                  </span>
                  <h4 className="text-lg font-black text-[#0F172A] mt-2">
                    Problem Received by Official Admins!
                  </h4>
                  <p className="text-xs text-[#64748B] mt-1 max-w-sm mx-auto">
                    Admin <span className="text-[#4F46E5] font-bold">{submittedTicket.topic.adminName}</span> ({submittedTicket.topic.adminTitle}) is reviewing your ticket and replying in the live chat right now!
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-left text-xs space-y-1.5 max-w-sm mx-auto">
                  <div className="flex items-center space-x-1.5 text-[#D97706] font-bold">
                    <span>{submittedTicket.topic.icon}</span>
                    <span>{submittedTicket.topic.title}</span>
                  </div>
                  <p className="text-[#475569] italic">"{submittedTicket.question}"</p>
                </div>

                <button
                  type="button"
                  onClick={handleReset}
                  className="px-6 py-2.5 rounded-2xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] text-white font-black text-xs uppercase tracking-wider shadow-md transition active:scale-95 cursor-pointer"
                >
                  Back to Official Office
                </button>
              </div>
            ) : (
              /* Question/Problem Submission Form */
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* 10 Admins Banner */}
                <div className="p-3 rounded-2xl bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#ECFEFF] border border-[#E2E8F0] flex items-center space-x-3">
                  <span className="text-2xl select-none">🏢</span>
                  <div className="text-xs">
                    <span className="font-black text-[#0F172A] block">
                      Chatzo Official Headquarters
                    </span>
                    <span className="text-[11px] text-[#475569]">
                      All 10 official admins on the seats are dedicated staff here to help new and existing users.
                    </span>
                  </div>
                </div>

                {/* Problem Category Picker */}
                <div>
                  <label className="text-xs font-black uppercase tracking-wider text-[#4F46E5] block mb-2 flex items-center justify-between">
                    <span>Select Problem / Query Category:</span>
                    <span className="text-[10px] text-[#64748B] lowercase font-normal">Choose topic</span>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {OFFICIAL_HELPDESK_TOPICS.map((topic) => {
                      const isSelected = selectedTopicId === topic.id;
                      return (
                        <div
                          key={topic.id}
                          onClick={() => {
                            soundEngine.playClick();
                            setSelectedTopicId(topic.id);
                          }}
                          className={`p-2.5 rounded-2xl border transition active:scale-98 cursor-pointer flex items-start space-x-2.5 ${
                            isSelected
                              ? 'bg-[#EEF2FF] border-[#6366F1] shadow-sm ring-1 ring-indigo-200'
                              : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#CBD5E1]'
                          }`}
                        >
                          <span className="text-xl shrink-0 mt-0.5 select-none">{topic.icon}</span>
                          <div className="min-w-0">
                            <h5 className="text-xs font-black text-[#0F172A] truncate">{topic.title}</h5>
                            <p className="text-[10px] text-[#64748B] line-clamp-1 mt-0.5">
                              Handled by {topic.adminName}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Assigned Official Admin Preview */}
                <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2.5">
                    <span className="text-lg">👨‍💼</span>
                    <div>
                      <span className="text-[10px] text-[#64748B] block">Designated Official Admin:</span>
                      <span className="font-bold text-[#0F172A]">
                        {activeTopic.adminName} ({activeTopic.adminTitle})
                      </span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-black">
                    ONLINE ON SEAT
                  </span>
                </div>

                {/* Detailed Problem Description Input */}
                <div>
                  <label className="text-xs font-black uppercase tracking-wider text-[#4F46E5] block mb-1.5 flex items-center justify-between">
                    <span>Describe Your Problem / Question:</span>
                    <span className="text-[10px] text-[#64748B] font-normal">Optional details</span>
                  </label>
                  <textarea
                    value={customQuestion}
                    onChange={(e) => setCustomQuestion(e.target.value)}
                    placeholder={`e.g., Hello ${activeTopic.adminName}, I have an issue with ${activeTopic.title.toLowerCase()}. Please help me resolve it.`}
                    rows={3}
                    className="w-full p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] placeholder-[#94A3B8] text-xs focus:outline-none focus:border-[#6366F1] transition resize-none"
                  />
                </div>

                {/* Submit Button */}
                <div className="pt-2 flex items-center justify-end space-x-2">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-4 py-2 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] text-xs font-bold text-[#475569] transition active:scale-95 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#8B5CF6] hover:brightness-110 text-white text-xs font-black uppercase tracking-wider shadow-md flex items-center space-x-1.5 transition active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>{isSubmitting ? 'Dispatching...' : 'Ask Official Admins'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
