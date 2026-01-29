import fs from 'fs';
import csv from 'csv-parser';

interface ParsedEmail {
  email: string;
  isValid: boolean;
}

export const parseCSV = (filePath: string): Promise<string[]> => {
  return new Promise((resolve, reject) => {
    const emails: string[] = [];
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (row) => {
        // Try to find email in common column names
        const email = row.email || row.Email || row.EMAIL || 
                     row.recipient || row.Recipient || 
                     Object.values(row)[0]; // Fallback to first column

        if (email && typeof email === 'string') {
          const trimmedEmail = email.trim();
          if (emailRegex.test(trimmedEmail)) {
            emails.push(trimmedEmail);
          }
        }
      })
      .on('end', () => {
        // Remove duplicates
        const uniqueEmails = [...new Set(emails)];
        resolve(uniqueEmails);
      })
      .on('error', (error) => {
        reject(error);
      });
  });
};

export const validateEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const parseEmailList = (emails: string[]): ParsedEmail[] => {
  return emails.map(email => ({
    email: email.trim(),
    isValid: validateEmail(email.trim())
  }));
};
