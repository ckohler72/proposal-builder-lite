#!/usr/bin/env node
/**
 * Test script for PDF generation functionality
 * @format
 */

const { generatePDF } = require('../lib/pdf-generator');
const path = require('path');

async function testPDFGeneration() {
	console.log('Testing PDF generation...\n');

	// Sample proposal data
	const sampleData = {
		title: 'Test Proposal',
		client: 'Test Client Inc.',
		projectType: 'Web Development',
		description:
			'This is a test proposal to verify PDF generation functionality.',
		scope: 'Development of a modern web application with responsive design.',
		timeline: '4-6 weeks',
		budget: '$10,000 - $15,000',
		deliverables:
			'Fully functional web application, documentation, and deployment.',
		terms: 'Payment due upon completion. 30-day warranty included.',
		contact: 'developer@example.com | (555) 123-4567',
		createdAt: new Date(),
		template: 'default',
	};

	try {
		const outputPath = path.resolve('test-proposal.pdf');
		await generatePDF(sampleData, outputPath);
		console.log('✅ PDF generated successfully!');
		console.log(`📄 Output file: ${outputPath}`);
	} catch (error) {
		console.error('❌ PDF generation failed:', error.message);
		process.exit(1);
	}
}

// Run if called directly
if (require.main === module) {
	testPDFGeneration();
}

module.exports = { testPDFGeneration };
