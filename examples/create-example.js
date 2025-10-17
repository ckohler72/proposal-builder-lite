#!/usr/bin/env node
/**
 * Example script demonstrating how to use the Proposal CLI programmatically
 *
 * @format
 */

const { createProposal } = require('./lib/commands');

async function createExampleProposal() {
	console.log('Creating an example proposal...\n');

	try {
		// Create a proposal using the web-development template
		await createProposal({
			template: 'web-development',
			format: 'markdown',
			output: 'example-proposal.md',
		});

		console.log('\nExample proposal created successfully!');
		console.log('Check the example-proposal.md file to see the output.');
	} catch (error) {
		console.error('Error creating example proposal:', error.message);
	}
}

// Run if called directly
if (require.main === module) {
	createExampleProposal();
}

module.exports = { createExampleProposal };
