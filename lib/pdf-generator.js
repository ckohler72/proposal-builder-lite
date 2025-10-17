/** @format */

const puppeteer = require('puppeteer');
const { marked } = require('marked');
const fs = require('fs-extra');
const path = require('path');

// Configure marked for better HTML output
marked.setOptions({
	gfm: true,
	breaks: true,
});

// Generate PDF from markdown content
async function generatePDF(data, outputPath) {
	const markdownContent = generateMarkdownForPDF(data);
	const htmlContent = await markdownToHTML(markdownContent);

	const browser = await puppeteer.launch({
		headless: 'new',
		args: ['--no-sandbox', '--disable-setuid-sandbox'],
	});

	try {
		const page = await browser.newPage();

		// Set content and wait for it to load
		await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

		// Generate PDF with professional styling
		await page.pdf({
			path: outputPath,
			format: 'A4',
			printBackground: true,
			margin: {
				top: '20mm',
				right: '15mm',
				bottom: '20mm',
				left: '15mm',
			},
		});
	} finally {
		await browser.close();
	}
}

// Generate markdown content optimized for PDF
function generateMarkdownForPDF(data) {
	const timestamp = data.createdAt
		? new Date(data.createdAt).toLocaleDateString()
		: new Date().toLocaleDateString();

	return `# ${data.title}

**Client:** ${data.client}  
**Project Type:** ${data.projectType}  
**Created:** ${timestamp}  
**Template:** ${data.template}

---

## Project Description

${data.description}

## Scope of Work

${
	data.scopeItems && data.scopeItems.length > 0
		? data.scopeItems
				.map((item) => `- **${item.task}**: ${item.hours} hours`)
				.join('\n')
		: data.scope
}

## Timeline

${data.timeline}

## Budget Range

${data.budget}


${
	data.terms
		? `## Terms & Conditions

${data.terms}

`
		: ''
}---

## Contact Information

${data.contact || 'Contact information not available'}

---

*This proposal was generated on ${timestamp} using the Proposal CLI tool.*
`;
}

// Convert markdown to HTML with professional styling
async function markdownToHTML(markdownContent) {
	const htmlContent = marked(markdownContent);

	return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Proposal</title>
    <style>
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 800px;
            margin: 0 auto;
            padding: 20px;
            background-color: #fff;
        }
        
        h1 {
            color: #2c3e50;
            border-bottom: 3px solid #3498db;
            padding-bottom: 10px;
            margin-bottom: 30px;
        }
        
        h2 {
            color: #34495e;
            margin-top: 30px;
            margin-bottom: 15px;
            border-left: 4px solid #3498db;
            padding-left: 15px;
        }
        
        h3 {
            color: #7f8c8d;
            margin-top: 25px;
            margin-bottom: 10px;
        }
        
        p {
            margin-bottom: 15px;
            text-align: justify;
        }
        
        strong {
            color: #2c3e50;
        }
        
        hr {
            border: none;
            height: 2px;
            background: linear-gradient(to right, #3498db, #ecf0f1);
            margin: 30px 0;
        }
        
        ul, ol {
            margin-bottom: 15px;
            padding-left: 25px;
        }
        
        li {
            margin-bottom: 8px;
        }
        
        blockquote {
            border-left: 4px solid #3498db;
            margin: 20px 0;
            padding: 10px 20px;
            background-color: #f8f9fa;
            font-style: italic;
        }
        
        code {
            background-color: #f1f2f6;
            padding: 2px 6px;
            border-radius: 3px;
            font-family: 'Courier New', monospace;
        }
        
        pre {
            background-color: #f8f9fa;
            padding: 15px;
            border-radius: 5px;
            overflow-x: auto;
            border-left: 4px solid #3498db;
        }
        
        .header-info {
            background-color: #f8f9fa;
            padding: 15px;
            border-radius: 5px;
            margin-bottom: 20px;
            border-left: 4px solid #3498db;
        }
        
        .footer {
            margin-top: 40px;
            padding-top: 20px;
            border-top: 1px solid #ecf0f1;
            font-size: 0.9em;
            color: #7f8c8d;
            text-align: center;
        }
        
        @media print {
            body {
                margin: 0;
                padding: 15px;
            }
            
            h1 {
                page-break-before: avoid;
            }
            
            h2 {
                page-break-after: avoid;
            }
            
            .page-break {
                page-break-before: always;
            }
        }
    </style>
</head>
<body>
    ${htmlContent}
</body>
</html>`;
}

module.exports = {
	generatePDF,
	generateMarkdownForPDF,
	markdownToHTML,
};
