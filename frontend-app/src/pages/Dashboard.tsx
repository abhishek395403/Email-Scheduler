import React, { useEffect, useState } from 'react';
import { Filter, Loader2, Send, Clock } from 'lucide-react';
import { getJobs } from '../services/api';
import { format } from 'date-fns';

interface Job {
  id: string;
  recipient: string;
  subject: string;
  body: string;
  scheduledAt: string;
  status: string;
  sender: {
    email: string;
  };
}

const Dashboard: React.FC = () => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [activeTab, setActiveTab] = useState<'scheduled' | 'sent'>('scheduled');

  const fetchJobs = async () => {
    try {
      const res = await getJobs();
      setJobs(res.data.jobs);
    } catch (error) {
      console.error('Failed to fetch jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
    const interval = setInterval(fetchJobs, 10000); // Polling every 10s
    return () => clearInterval(interval);
  }, []);

  // Filter jobs based on active tab
  const filteredJobs = jobs.filter(job => {
    if (activeTab === 'scheduled') {
      return job.status === 'scheduled';
    } else {
      return job.status === 'sent' || job.status === 'failed';
    }
  });

  if (selectedJob) {
    return (
      <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
        {/* Detail Header */}
        <div className="flex items-center justify-between">
           <div className="flex items-center space-x-4">
              <button 
                onClick={() => setSelectedJob(null)}
                className="p-2 hover:bg-gray-100 rounded-lg text-gray-400 transition-colors"
              >
                <Filter className="rotate-90" size={18} /> {/* Using Filter as a mock back arrow */}
              </button>
              <div>
                <h2 className="text-lg font-bold text-gray-900">{selectedJob.recipient}, {selectedJob.subject}</h2>
                <p className="text-xs text-gray-400 font-medium">Scheduled for {format(new Date(selectedJob.scheduledAt), 'ppp')}</p>
              </div>
           </div>
           <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-400">
                 <Loader2 size={14} />
              </div>
           </div>
        </div>

        {/* Email Content Area */}
        <div className="bg-white rounded-3xl border border-gray-100 overflow-hidden shadow-sm">
           {/* Sender Bar */}
           <div className="px-8 py-4 border-b border-gray-50 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                 <div className="w-8 h-8 rounded-full bg-primary-500 flex items-center justify-center text-white text-xs font-bold">
                    {selectedJob.sender.email.charAt(0).toUpperCase()}
                 </div>
                 <div>
                    <p className="text-sm font-bold text-gray-900">{selectedJob.sender.email}</p>
                    <p className="text-[10px] text-gray-400 font-medium">to {selectedJob.recipient}</p>
                 </div>
              </div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{format(new Date(selectedJob.scheduledAt), 'MMM dd, HH:mm')}</span>
           </div>

           {/* Message Body */}
           <div className="p-8 space-y-6">
              <div className="prose prose-sm max-w-none text-gray-700 leading-relaxed font-sans">
                 <p className="font-bold text-gray-900">Hey {selectedJob.recipient.split('@')[0]},</p>
                 <p>{selectedJob.body}</p>
                 
                 {/* Mock Warning Box from Mockup */}
                 <div className="bg-yellow-50/50 border-l-4 border-yellow-400 p-4 my-6 rounded-r-xl">
                    <p className="text-[11px] font-bold text-gray-800">
                       <span className="uppercase tracking-tighter mr-2">Extremely Exclusive:</span>
                       Help 5 Goals Worldwide Per Year (B2C/SaaS investment)
                    </p>
                    <p className="text-[10px] text-gray-600 mt-1">To explore reaching your private 5 goal better, simply reply 'GET IN' now and setup...</p>
                 </div>

                 <p>Plan back for world-class performance.</p>
                 <p className="mt-4">Best,<br/><span className="font-bold text-gray-900">{selectedJob.sender.email.split('@')[0]}</span></p>
                 <p className="text-[10px] text-gray-400 italic mt-4">P.S. always remember that you can develop world-class technical skills 🚀</p>
              </div>

              {/* Mock Attachments from Mockup */}
              <div className="flex items-center space-x-3 pt-6 border-t border-gray-50">
                 <div className="w-48 h-32 bg-gray-50 rounded-2xl border border-gray-100 flex flex-col justify-end p-3 relative overflow-hidden group">
                    <div className="absolute inset-0 bg-blue-100/30 flex items-center justify-center">
                       <Send className="text-blue-400 opacity-20" size={48} />
                    </div>
                    <div className="relative z-10 bg-white/80 backdrop-blur-md p-2 rounded-lg border border-white/20">
                       <p className="text-[9px] font-bold text-gray-700 truncate">Tesla_Cars_745.png</p>
                    </div>
                 </div>
                 <div className="w-48 h-32 bg-gray-50 rounded-2xl border border-gray-100 flex flex-col justify-end p-3 relative overflow-hidden group">
                    <div className="absolute inset-0 bg-orange-100/30 flex items-center justify-center">
                       <Clock className="text-orange-400 opacity-20" size={48} />
                    </div>
                    <div className="relative z-10 bg-white/80 backdrop-blur-md p-2 rounded-lg border border-white/20">
                       <p className="text-[9px] font-bold text-gray-700 truncate">Roadmap_2025.png</p>
                    </div>
                 </div>
              </div>
           </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-sans animate-in fade-in duration-500">
      {/* Tabs */}
      <div className="flex items-center space-x-1 bg-gray-100 p-1 rounded-lg w-fit">
        <button
          onClick={() => setActiveTab('scheduled')}
          className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${
            activeTab === 'scheduled'
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Scheduled
          {jobs.filter(j => j.status === 'scheduled').length > 0 && (
            <span className="ml-2 bg-primary-100 text-primary-600 px-2 py-0.5 rounded-full text-xs font-bold">
              {jobs.filter(j => j.status === 'scheduled').length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('sent')}
          className={`px-6 py-2 rounded-md text-sm font-medium transition-all ${
            activeTab === 'sent'
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Sent
          {jobs.filter(j => j.status === 'sent' || j.status === 'failed').length > 0 && (
            <span className="ml-2 bg-green-100 text-green-600 px-2 py-0.5 rounded-full text-xs font-bold">
              {jobs.filter(j => j.status === 'sent' || j.status === 'failed').length}
            </span>
          )}
        </button>
      </div>

      {/* List Header */}
      <div className="flex items-center justify-between px-2">
        <h2 className="text-sm font-bold text-gray-900 uppercase tracking-widest flex items-center space-x-2">
           <span>{activeTab === 'scheduled' ? 'Scheduled Emails' : 'Sent Emails'}</span>
           <span className="bg-gray-100 px-2 py-0.5 rounded text-[10px] text-gray-500">{filteredJobs.length}</span>
        </h2>
        <div className="flex items-center space-x-2">
           <Filter size={16} className="text-gray-400 cursor-pointer hover:text-gray-600" />
        </div>
      </div>

      {/* Email List */}
      <div className="space-y-2">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-gray-400">
            <Loader2 className="animate-spin mb-4" size={32} />
            <p className="text-sm font-medium">Loading your outreach...</p>
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="py-20 text-center text-gray-400 border-2 border-dashed border-gray-100 rounded-2xl">
            {activeTab === 'scheduled' ? (
              <>
                <Clock className="mx-auto mb-4 opacity-20" size={48} />
                <p className="text-sm font-medium mb-2">No scheduled emails</p>
                <p className="text-xs text-gray-400">Click "Compose" to schedule your first email</p>
              </>
            ) : (
              <>
                <Send className="mx-auto mb-4 opacity-20" size={48} />
                <p className="text-sm font-medium mb-2">No sent emails yet</p>
                <p className="text-xs text-gray-400">Your sent emails will appear here</p>
              </>
            )}
          </div>
        ) : (
          filteredJobs.map((job) => (
            <div 
              key={job.id} 
              onClick={() => setSelectedJob(job)}
              className="bg-white p-4 rounded-xl border border-gray-100 hover:border-primary-100 hover:shadow-sm transition-all cursor-pointer flex items-center justify-between group"
            >
              <div className="flex items-center space-x-4">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                  job.status === 'sent' ? 'bg-green-50 text-green-600' :
                  job.status === 'failed' ? 'bg-red-50 text-red-600' :
                  'bg-orange-50 text-orange-500'
                }`}>
                  <span className="text-xs font-bold uppercase">{job.recipient.charAt(0)}</span>
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-tighter">To:</span>
                    <span className="text-sm font-bold text-gray-900">{job.recipient}</span>
                  </div>
                  <p className="text-xs text-gray-500 line-clamp-1 mt-0.5">{job.subject}</p>
                </div>
              </div>

              <div className="text-right">
                <div className="flex items-center space-x-2 justify-end">
                   <div className={`w-2 h-2 rounded-full ${
                      job.status === 'sent' ? 'bg-green-500' :
                      job.status === 'failed' ? 'bg-red-500' :
                      'bg-orange-400'
                   }`} />
                   <span className="text-[11px] font-bold text-gray-700">
                      {format(new Date(job.scheduledAt), 'MMM dd, HH:mm')}
                   </span>
                </div>
                <p className="text-[10px] text-gray-400 font-medium mt-1">
                   via {job.sender.email}
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Dashboard;
