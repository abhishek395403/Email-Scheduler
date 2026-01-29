import React, { useState, useEffect } from 'react';
import { 
  ChevronLeft, 
  Upload, 
  Clock, 
  X, 
  Type, 
  Bold, 
  Italic, 
  Underline, 
  AlignLeft, 
  AlignCenter, 
  AlignRight,
  List,
  Link,
  Image,
  Smile,
  Palette,
  Paperclip,
  RotateCcw,
  RotateCw,
  ChevronDown,
  HelpCircle,
  Check
} from 'lucide-react';
import { getSenders, scheduleEmail, bulkSchedule } from '../services/api';

interface ComposeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface Sender {
  id: string;
  email: string;
  name: string;
}

const ComposeModal: React.FC<ComposeModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [senders, setSenders] = useState<Sender[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchingSenders, setFetchingSenders] = useState(true);
  const [recipients, setRecipients] = useState<string[]>([]);
  const [recipientInput, setRecipientInput] = useState('');
  const [hourlyLimit, setHourlyLimit] = useState('50'); // Default from backend MAX_EMAILS_PER_HOUR_PER_SENDER
  const [attachments, setAttachments] = useState<File[]>([]);
  
  const [formData, setFormData] = useState({
    senderId: '',
    subject: '',
    body: '',
    scheduledAt: new Date().toISOString().slice(0, 16),
    delayBetweenEmails: 2, // Default: 2 seconds between emails
  });
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    if (isOpen) {
      console.log('[ComposeModal] Fetching senders...');
      setFetchingSenders(true);
      
      getSenders()
        .then(res => {
          console.log('[ComposeModal] Senders response:', res.data);
          
          if (res.data.success && res.data.senders) {
            setSenders(res.data.senders);
            console.log('[ComposeModal] Loaded senders:', res.data.senders.length);
            
            if (res.data.senders.length > 0) {
              setFormData(prev => ({ ...prev, senderId: res.data.senders[0].id }));
              console.log('[ComposeModal] Selected first sender:', res.data.senders[0].email);
            } else {
              console.warn('[ComposeModal] No senders available!');
              alert('⚠️ No email senders configured. Please add a sender first.');
            }
          } else {
            console.error('[ComposeModal] Invalid response format:', res.data);
          }
        })
        .catch(error => {
          console.error('[ComposeModal] Failed to fetch senders:', error);
          console.error('[ComposeModal] Error details:', error.response?.data || error.message);
          alert(`❌ Failed to load senders\n\nError: ${error.response?.data?.error || error.message}\n\nCheck:\n1. Backend is running on port 5000\n2. Check browser console for details`);
        })
        .finally(() => {
          setFetchingSenders(false);
          console.log('[ComposeModal] Sender fetch complete');
        });
    }
  }, [isOpen]);

  const handleAddRecipient = () => {
    if (recipientInput.trim() && isValidEmail(recipientInput.trim())) {
      setRecipients([...recipients, recipientInput.trim()]);
      setRecipientInput('');
    }
  };

  const handleRemoveRecipient = (index: number) => {
    setRecipients(recipients.filter((_, i) => i !== index));
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === ' ') {
      e.preventDefault();
      handleAddRecipient();
    }
  };

  const handleRecipientInputBlur = () => {
    // Auto-add email when user clicks away
    if (recipientInput.trim()) {
      handleAddRecipient();
    }
  };

  const handlePasteEmails = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData('text');
    
    // Split by common separators: comma, semicolon, space, newline
    const emails = pastedText
      .split(/[,;\s\n]+/)
      .map(email => email.trim())
      .filter(email => email && isValidEmail(email));
    
    if (emails.length > 0) {
      setRecipients(prev => [...prev, ...emails]);
      setRecipientInput('');
    }
  };

  const isValidEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (uploadedFile) {
      setFile(uploadedFile);
      // Parse CSV to show preview
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        const lines = text.split('\n').filter(line => line.trim());
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        
        // Extract emails from CSV
        const csvEmails = lines
          .slice(1) // Skip header
          .map(line => {
            // Handle CSV with multiple columns - try to find email column
            const parts = line.split(',');
            return parts.find(part => emailRegex.test(part.trim()))?.trim();
          })
          .filter(email => email) as string[];
        
        const uniqueEmails = [...new Set(csvEmails)];
        
        // Show preview (first 3 + count)
        const previewCount = Math.min(3, uniqueEmails.length);
        const preview = uniqueEmails.slice(0, previewCount).join(', ');
        const remaining = uniqueEmails.length - previewCount;
        
        const message = remaining > 0
          ? `✅ CSV uploaded: ${uploadedFile.name}\n\nFound ${uniqueEmails.length} emails:\n${preview} +${remaining} more\n\nEmails will be validated on server.`
          : `✅ CSV uploaded: ${uploadedFile.name}\n\nFound ${uniqueEmails.length} emails:\n${preview}`;
        
        alert(message);
      };
      reader.readAsText(uploadedFile);
    }
  };

  const handleAttachmentUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      const newAttachments = Array.from(files);
      setAttachments(prev => [...prev, ...newAttachments]);
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    // Validation
    if (!formData.senderId) {
      alert('Please select a sender');
      return;
    }

    if (!formData.subject.trim()) {
      alert('Please enter an email subject');
      return;
    }

    if (recipients.length === 0 && !file) {
      alert('Please add at least one recipient or upload a CSV file');
      return;
    }

    // Convert scheduledAt to ISO string
    const scheduledAtISO = new Date(formData.scheduledAt).toISOString();

    setLoading(true);
    try {
      if (file || recipients.length > 1) {
        // Use bulk schedule endpoint
        const data = new FormData();
        data.append('senderId', formData.senderId);
        data.append('subject', formData.subject);
        data.append('body', formData.body || '');
        data.append('scheduledAt', scheduledAtISO);
        data.append('delayBetweenEmails', formData.delayBetweenEmails.toString());
        data.append('hourlyLimit', hourlyLimit); // Send user-specified limit
        
        if (file) {
          data.append('file', file);
        }
        
        if (recipients.length > 0) {
          data.append('recipients', JSON.stringify(recipients));
        }

        // Add attachments
        attachments.forEach((attachment) => {
          data.append('attachments', attachment);
        });
        
        const response = await bulkSchedule(data);
        
        if (response.data.success) {
          alert(`✅ Success! Scheduled ${response.data.count} emails\n${response.data.message || ''}`);
          onSuccess();
          onClose();
        }
      } else if (recipients.length === 1) {
        // Single email - use scheduleEmail endpoint
        const response = await scheduleEmail({
          senderId: formData.senderId,
          recipient: recipients[0],
          subject: formData.subject,
          body: formData.body || '',
          scheduledAt: scheduledAtISO
        });
        
        if (response.data.success) {
          alert(`✅ Email scheduled successfully!\nRecipient: ${recipients[0]}\nScheduled for: ${new Date(scheduledAtISO).toLocaleString()}`);
          onSuccess();
          onClose();
        }
      }
    } catch (error: any) {
      console.error('Scheduling failed:', error);
      const errorMsg = error.response?.data?.error || error.message || 'Unknown error';
      alert(`❌ Failed to schedule email(s)\n\nError: ${errorMsg}\n\nCheck console and backend logs for details.`);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-white">
      <div className="w-full h-full flex flex-col font-sans max-w-6xl mx-auto shadow-2xl relative">
        {/* Header */}
        <div className="px-8 py-4 flex items-center justify-between shrink-0 border-b border-gray-100">
          <div className="flex items-center space-x-4">
            <button 
              onClick={onClose}
              className="p-1 hover:bg-gray-100 rounded-lg text-gray-900 transition-colors"
            >
              <ChevronLeft size={24} />
            </button>
            <h2 className="text-xl font-semibold text-gray-900">Compose New Email</h2>
          </div>
          <div className="flex items-center space-x-4">
            <label className="relative cursor-pointer group">
              <div className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <Upload size={20} className="text-gray-600" />
                {attachments.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-green-500 text-white text-xs w-4 h-4 flex items-center justify-center rounded-full font-bold">
                    {attachments.length}
                  </span>
                )}
              </div>
              <div className="absolute top-full right-0 mt-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                {attachments.length > 0 ? `${attachments.length} file(s) attached` : 'Attach files'}
              </div>
              <input
                type="file"
                className="hidden"
                multiple
                onChange={handleAttachmentUpload}
                accept="image/*,.pdf,.doc,.docx,.txt"
              />
            </label>
            <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
              <Clock size={20} className="text-gray-600" />
            </button>
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="px-6 py-2 bg-primary-600 text-white rounded-lg font-medium text-sm hover:bg-primary-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Scheduling...</span>
                </>
              ) : (
                <span>Send Later</span>
              )}
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-auto px-16 py-8 space-y-8">
          {/* From Field */}
          <div className="flex items-center space-x-8">
            <span className="w-24 text-sm text-gray-600 font-medium">From</span>
            <div className="relative flex-1 max-w-sm">
              {fetchingSenders ? (
                <div className="h-12 bg-gray-50 animate-pulse rounded-lg" />
              ) : (
                <select 
                  value={formData.senderId}
                  onChange={(e) => setFormData({ ...formData, senderId: e.target.value })}
                  className="w-full bg-gray-50 border border-gray-200 px-4 py-3 rounded-lg text-sm font-medium text-gray-900 appearance-none outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all pr-10"
                >
                  {senders.map(s => (
                    <option key={s.id} value={s.id}>{s.email}</option>
                  ))}
                </select>
              )}
              <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400" />
            </div>
          </div>

          {/* To Field */}
          <div className="flex items-start space-x-8">
            <span className="w-24 text-sm text-gray-600 font-medium pt-3">To</span>
            <div className="flex-1">
              <div className="flex flex-wrap gap-2 mb-3 p-3 min-h-12 bg-gray-50 border border-gray-200 rounded-lg focus-within:ring-2 focus-within:ring-primary-500 focus-within:border-primary-500 transition-all">
                {recipients.slice(0, 3).map((email, index) => (
                  <div key={index} className="flex items-center bg-white px-3 py-1.5 rounded-md border border-gray-200 shadow-sm">
                    <span className="text-sm text-gray-900">{email}</span>
                    <button
                      onClick={() => handleRemoveRecipient(index)}
                      className="ml-2 text-gray-400 hover:text-red-600 transition-colors"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
                {recipients.length > 3 && (
                  <div className="flex items-center bg-primary-100 text-primary-700 px-3 py-1.5 rounded-md border border-primary-200 shadow-sm font-medium">
                    <span className="text-sm">+{recipients.length - 3}</span>
                    <button
                      onClick={() => setRecipients(recipients.slice(0, 3))}
                      className="ml-2 text-primary-500 hover:text-red-600 transition-colors"
                      title="Clear additional emails"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
                <input
                  type="text"
                  placeholder={recipients.length === 0 ? "recipient@example.com (Enter, comma, or space to add)" : "Add another..."}
                  value={recipientInput}
                  onChange={(e) => setRecipientInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  onBlur={handleRecipientInputBlur}
                  onPaste={handlePasteEmails}
                  className="flex-1 min-w-[200px] bg-transparent outline-none text-sm font-medium text-gray-900 placeholder-gray-400 px-2"
                />
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <label className="flex items-center space-x-2 cursor-pointer hover:opacity-80 transition-opacity">
                    <Paperclip size={16} className="text-primary-600" />
                    <span className="text-sm font-medium text-primary-600">Upload List</span>
                    <input 
                      type="file" 
                      className="hidden" 
                      accept=".csv,.txt" 
                      onChange={handleFileUpload}
                    />
                  </label>
                  {file && (
                    <span className="text-sm text-gray-600 flex items-center space-x-2">
                      <Check size={14} className="text-green-600" />
                      <span>{file.name}</span>
                      <button
                        onClick={() => setFile(null)}
                        className="text-gray-400 hover:text-red-600"
                      >
                        <X size={14} />
                      </button>
                    </span>
                  )}
                </div>
                {recipients.length > 0 && (
                  <span className="text-xs text-gray-500 font-medium">
                    {recipients.length} recipient{recipients.length > 1 ? 's' : ''}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Subject Field */}
          <div className="flex items-center space-x-8">
            <span className="w-24 text-sm text-gray-600 font-medium">Subject</span>
            <input
              type="text"
              placeholder="Subject"
              value={formData.subject}
              onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              className="flex-1 bg-gray-50 border border-gray-200 px-4 py-3 rounded-lg text-sm font-medium text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all"
            />
          </div>

          {/* Scheduled Time Field */}
          <div className="flex items-center space-x-8">
            <span className="w-24 text-sm text-gray-600 font-medium">Send At</span>
            <div className="flex items-center space-x-4">
              <input
                type="datetime-local"
                value={formData.scheduledAt}
                onChange={(e) => setFormData({ ...formData, scheduledAt: e.target.value })}
                className="bg-gray-50 border border-gray-200 px-4 py-3 rounded-lg text-sm font-medium text-gray-900 outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all"
              />
              <button
                onClick={() => {
                  const now = new Date();
                  now.setMinutes(now.getMinutes() + 2); // 2 minutes from now
                  // Format for datetime-local input (YYYY-MM-DDTHH:mm)
                  const year = now.getFullYear();
                  const month = String(now.getMonth() + 1).padStart(2, '0');
                  const day = String(now.getDate()).padStart(2, '0');
                  const hours = String(now.getHours()).padStart(2, '0');
                  const minutes = String(now.getMinutes()).padStart(2, '0');
                  const formattedTime = `${year}-${month}-${day}T${hours}:${minutes}`;
                  setFormData({ ...formData, scheduledAt: formattedTime });
                }}
                className="px-4 py-2 text-sm text-primary-600 hover:text-primary-700 font-medium"
              >
                Set to Now +2min
              </button>
              <button
                onClick={() => {
                  const tomorrow = new Date();
                  tomorrow.setDate(tomorrow.getDate() + 1);
                  const year = tomorrow.getFullYear();
                  const month = String(tomorrow.getMonth() + 1).padStart(2, '0');
                  const day = String(tomorrow.getDate()).padStart(2, '0');
                  const hours = String(tomorrow.getHours()).padStart(2, '0');
                  const minutes = String(tomorrow.getMinutes()).padStart(2, '0');
                  const formattedTime = `${year}-${month}-${day}T${hours}:${minutes}`;
                  setFormData({ ...formData, scheduledAt: formattedTime });
                }}
                className="px-4 py-2 text-sm text-primary-600 hover:text-primary-700 font-medium"
              >
                Tomorrow
              </button>
            </div>
          </div>

          {/* Scheduling Controls */}
          <div className="flex items-center space-x-12 bg-gray-50 p-6 rounded-xl">
            <div className="flex items-center space-x-4">
              <span className="text-sm font-medium text-gray-700 whitespace-nowrap">Delay between 2 emails</span>
              <div className="relative">
                <input 
                  type="number" 
                  min="0"
                  max="3600"
                  placeholder="2"
                  value={formData.delayBetweenEmails}
                  onChange={(e) => setFormData({ ...formData, delayBetweenEmails: Math.max(0, parseInt(e.target.value) || 0) })}
                  className="w-24 px-4 py-2.5 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-900 text-center outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500">sec</span>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm font-medium text-gray-700 whitespace-nowrap">Hourly Limit</span>
              <div className="relative">
                <input 
                  type="number" 
                  min="1"
                  max="1000"
                  placeholder="50"
                  value={hourlyLimit}
                  onChange={(e) => setHourlyLimit(e.target.value)}
                  className="w-24 px-4 py-2.5 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-900 text-center outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500">emails</span>
              </div>
            </div>
            <div className="text-xs text-gray-500">
              <p>💡 Delay: Time gap between each email send</p>
              <p>💡 Limit: Max emails per hour for this sender</p>
            </div>
          </div>

          {/* Email Body Editor */}
          <div className="border border-gray-200 rounded-xl overflow-hidden shadow-sm">
            {/* Editor Toolbar */}
            <div className="bg-gray-50 border-b border-gray-200 px-6 py-3 flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-2">
                  <button className="p-2 hover:bg-white rounded transition-colors">
                    <RotateCcw size={16} className="text-gray-600" />
                  </button>
                  <button className="p-2 hover:bg-white rounded transition-colors">
                    <RotateCw size={16} className="text-gray-600" />
                  </button>
                  <div className="w-px h-4 bg-gray-300 mx-2" />
                </div>
                
                <div className="flex items-center space-x-2">
                  <div className="relative group">
                    <button className="p-2 hover:bg-white rounded transition-colors flex items-center space-x-1">
                      <Type size={16} className="text-gray-600" />
                      <ChevronDown size={12} className="text-gray-400" />
                    </button>
                  </div>
                  <div className="w-px h-4 bg-gray-300 mx-2" />
                </div>
                
                <div className="flex items-center space-x-1">
                  <button className="p-2 hover:bg-white rounded transition-colors">
                    <Bold size={16} className="text-gray-600" />
                  </button>
                  <button className="p-2 hover:bg-white rounded transition-colors">
                    <Italic size={16} className="text-gray-600" />
                  </button>
                  <button className="p-2 hover:bg-white rounded transition-colors">
                    <Underline size={16} className="text-gray-600" />
                  </button>
                  <div className="w-px h-4 bg-gray-300 mx-2" />
                </div>
                
                <div className="flex items-center space-x-1">
                  <button className="p-2 hover:bg-white rounded transition-colors">
                    <AlignLeft size={16} className="text-gray-600" />
                  </button>
                  <button className="p-2 hover:bg-white rounded transition-colors">
                    <AlignCenter size={16} className="text-gray-600" />
                  </button>
                  <button className="p-2 hover:bg-white rounded transition-colors">
                    <AlignRight size={16} className="text-gray-600" />
                  </button>
                  <div className="w-px h-4 bg-gray-300 mx-2" />
                </div>
                
                <div className="flex items-center space-x-1">
                  <button className="p-2 hover:bg-white rounded transition-colors">
                    <List size={16} className="text-gray-600" />
                  </button>
                  <button className="p-2 hover:bg-white rounded transition-colors">
                    <Link size={16} className="text-gray-600" />
                  </button>
                  <button className="p-2 hover:bg-white rounded transition-colors">
                    <Image size={16} className="text-gray-600" />
                  </button>
                  <button className="p-2 hover:bg-white rounded transition-colors">
                    <Smile size={16} className="text-gray-600" />
                  </button>
                  <button className="p-2 hover:bg-white rounded transition-colors">
                    <Palette size={16} className="text-gray-600" />
                  </button>
                  <div className="w-px h-4 bg-gray-300 mx-2" />
                </div>
                
                <button className="p-2 hover:bg-white rounded transition-colors">
                  <HelpCircle size={16} className="text-gray-600" />
                </button>
              </div>
            </div>
            
            {/* Text Area */}
            <textarea
              placeholder="Type Your Reply..."
              value={formData.body}
              onChange={(e) => setFormData({ ...formData, body: e.target.value })}
              className="w-full min-h-[300px] p-8 bg-white outline-none text-base text-gray-700 placeholder-gray-400 resize-none leading-relaxed font-sans"
            />
          </div>

          {/* Attachments Preview */}
          {attachments.length > 0 && (
            <div className="border border-gray-200 rounded-xl p-4">
              <h3 className="text-sm font-medium text-gray-700 mb-3 flex items-center">
                <Paperclip size={16} className="mr-2" />
                Attachments ({attachments.length})
              </h3>
              <div className="space-y-2">
                {attachments.map((file, index) => (
                  <div key={index} className="flex items-center justify-between bg-gray-50 p-3 rounded-lg">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
                        <Paperclip size={16} className="text-primary-600" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">{file.name}</p>
                        <p className="text-xs text-gray-500">{(file.size / 1024).toFixed(1)} KB</p>
                      </div>
                    </div>
                    <button
                      onClick={() => removeAttachment(index)}
                      className="text-gray-400 hover:text-red-600 transition-colors"
                    >
                      <X size={18} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end space-x-4 pt-6">
            <button
              onClick={onClose}
              className="px-8 py-3 border border-gray-300 text-gray-700 rounded-lg font-medium text-sm hover:bg-gray-50 transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={loading || (recipients.length === 0 && !file)}
              className="px-8 py-3 bg-primary-600 text-white rounded-lg font-medium text-sm hover:bg-primary-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Scheduling...' : 'Schedule Emails'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
                                                                                                                                                                         
export default ComposeModal;                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              