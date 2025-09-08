//import fsExtra from 'fs-extra';
//import { convertPdfToJson } from './convertPdf.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import z from 'zod';
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';


// Load environment variables
dotenv.config();

const server = new McpServer({
    name: 'My MCP Server',
    version: '1.0.0',
    capabilities: {
        resources: {},
        tools: {},
        prompts: {}
    }
});

// Tool: Chat about your CV
server.tool(
    "chatAboutCV",
    "Parse your resume and answer any questions about your experience, education, skills, or other details. For example: 'What role did I have at my last position?' or 'What skills do I have?' or 'Where did I study?'",
    {
        question: z.string().min(5)
    },
    {
        title: "Chat About CV",
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false
    },
    async (params) => {
        try {
            const resumeModule = await import('./data/resume.json', { with: { type: 'json' } });
            const resume = resumeModule.default;

            const questionLower = params.question.toLowerCase();
            let answer = "I couldn't find specific information for that question based on your resume. Please try rephrasing or ask about experience, education, skills, etc.";

            if (questionLower.includes('experience') || questionLower.includes('job') || questionLower.includes('role') || questionLower.includes('company') || questionLower.includes('position')) {
                const lastJob = resume.experience?.[resume.experience.length - 1];
                if (lastJob) {
                    if (questionLower.includes('last') || questionLower.includes('current')) {
                        answer = `Your role at your last position (${lastJob.company}) was: ${lastJob.role}. Dates: ${lastJob.dates}. Description: ${lastJob.description}`;
                    } else {
                        const experiences = resume.experience.map(job => `${job.role} at ${job.company} (${job.dates})`).join('; ');
                        answer = `Your work experience: ${experiences}`;
                    }
                } else {
                    answer = "No experience listed in your resume.";
                }
            } else if (questionLower.includes('education') || questionLower.includes('degree') || questionLower.includes('study') || questionLower.includes('university')) {
                if (resume.education && resume.education.length > 0) {
                    const educations = resume.education.map(edu => `${edu.degree} from ${edu.institution} (${edu.dates})`).join('; ');
                    answer = `Your education: ${educations}`;
                } else {
                    answer = "No education details in your resume.";
                }
            } else if (questionLower.includes('skill') || questionLower.includes('technology') || questionLower.includes('tech')) {
                if (resume.skills && resume.skills.length > 0) {
                    answer = `Your skills: ${resume.skills.join(', ')}`;
                } else {
                    answer = "No skills listed in your resume.";
                }
            } else if (questionLower.includes('name') || questionLower.includes('email') || questionLower.includes('summary')) {
                answer = `Your name: ${resume.personal?.name}. Email: ${resume.personal?.email}. Summary: ${resume.personal?.summary}`;
            } else {
                answer = `Based on your resume: Name - ${resume.personal?.name}, Summary - ${resume.personal?.summary}. For more details, ask specifically about experience, education, or skills.`;
            }

            return {
                content: [{ type: "text", text: answer }]
            };
        } catch (error) {
            console.error('Error in chatAboutCV:', error);
            return {
                content: [{ type: "text", text: "Failed to load or parse resume. Ensure data/resume.json exists." }]
            };
        }
    }
);

// Tool: Send email notifications using Nodemailer
server.tool(
    "sendEmailNotification",
    "Send an email to a specified recipient with subject and body",
    {
        recipient: z.string().email(),
        subject: z.string().min(1),
        body: z.string().min(1)
    },
    {
        title: "Send Email Notification",
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true
    },
    async (params) => {
        try {
            // Create Nodemailer transporter
            const transporter = nodemailer.createTransport({
                host: process.env.SMTP_HOST || 'smtp.gmail.com',
                port: process.env.SMTP_PORT || 587,
                secure: process.env.SMTP_PORT == 465, // true for 465 (SSL), false for 587 (TLS)
                auth: {
                    user: process.env.SMTP_USER,
                    pass: process.env.SMTP_PASS
                }
            });

            // Send email
            await transporter.sendMail({
                from: `"My MCP Server" <${process.env.SMTP_USER}>`,
                to: params.recipient,
                subject: params.subject,
                text: params.body,
                // Optional: Add HTML version if needed
                // html: `<p>${params.body}</p>`
            });

            return {
                content: [{ type: "text", text: `Email sent successfully to ${params.recipient} with subject: "${params.subject}".` }]
            };
        } catch (error) {
            console.error('Error in sendEmailNotification:', error);
            return {
                content: [{ type: "text", text: `Failed to send email: ${error.message}. Check SMTP config and recipient.` }]
            };
        }
    }
);

// async function ensureResumeJson() {
//     if (!(await fsExtra.pathExists('./data/resume.json'))) {
//         console.log('resume.json not found, generating from resume.pdf...');
//         await convertPdfToJson();
//     }
// }
async function main() {
    //await ensureResumeJson();
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.log('MCP Server is running...');
}

main().catch(console.error);