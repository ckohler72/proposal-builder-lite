/** @format */

const chalk = require('chalk');

// Helper function to convert \n to actual line breaks
function formatText(text) {
	if (!text) return '';
	return text.replace(/\\n/g, '\n');
}

// Validate proposal data against template requirements
function validateProposal(data, template) {
	const errors = [];

	template.fields.forEach((field) => {
		if (
			field.required &&
			(!data[field.name] || data[field.name].toString().trim() === '')
		) {
			errors.push(`${field.label} is required`);
		}
	});

	return {
		valid: errors.length === 0,
		errors,
	};
}

// Generate markdown output
function generateMarkdown(data) {
	const timestamp = data.createdAt
		? new Date(data.createdAt).toLocaleDateString()
		: new Date().toLocaleDateString();

	// Add cost breakdown if available
	const costBreakdown = data.costBreakdown
		? `
## Cost Breakdown

- **Total Hours:** ${data.totalHours || data.hours || 'N/A'}
- **Hourly Rate:** ${data.userInfo ? `$${data.userInfo.rate}/hour` : 'N/A'}
- **Base Cost:** ${
				data.costBreakdown.baseCost ? `$${data.costBreakdown.baseCost}` : 'N/A'
		  }
- **Buffer (${data.costBreakdown.bufferPercentage}%):** ${
				data.costBreakdown.buffer ? `$${data.costBreakdown.buffer}` : 'N/A'
		  }
- **Total Cost:** ${
				data.costBreakdown.totalCost
					? `$${data.costBreakdown.totalCost}`
					: 'N/A'
		  }

`
		: '';

	return `# ${data.title}

**Client:** ${data.client}  
**Project Type:** ${data.projectType}  
**Created:** ${timestamp}  
**Template:** ${data.template}

---

## Project Description

${formatText(data.description)}

## Scope of Work

${
	data.scopeItems && data.scopeItems.length > 0
		? data.scopeItems
				.map((item) => `- **${item.task}**: ${item.hours} hours`)
				.join('\n')
		: formatText(data.scope)
}

${
	data.hours
		? `## Estimated Hours

${data.hours} hours

`
		: ''
}## Timeline

${data.timeline || 'To be determined'}

## Budget Range

${data.budget || 'To be determined'}

${costBreakdown}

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

// Generate JSON output
function generateJSON(data) {
	return JSON.stringify(
		{
			metadata: {
				title: data.title,
				client: data.client,
				projectType: data.projectType,
				createdAt: data.createdAt,
				template: data.template,
			},
			content: {
				description: data.description,
				scope: data.scope,
				timeline: data.timeline,
				budget: data.budget,
				deliverables: data.deliverables,
				terms: data.terms,
				contact: data.contact,
			},
		},
		null,
		2
	);
}

// Format currency
function formatCurrency(amount) {
	return new Intl.NumberFormat('en-US', {
		style: 'currency',
		currency: 'USD',
	}).format(amount);
}

// Format date
function formatDate(date) {
	return new Date(date).toLocaleDateString('en-US', {
		year: 'numeric',
		month: 'long',
		day: 'numeric',
	});
}

// Sanitize filename
function sanitizeFilename(filename) {
	return filename.replace(/[^a-zA-Z0-9.-]/g, '-').toLowerCase();
}

module.exports = {
	validateProposal,
	generateMarkdown,
	generateJSON,
	formatCurrency,
	formatDate,
	sanitizeFilename,
};
