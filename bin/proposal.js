#!/usr/bin/env node
/** @format */

const { Command } = require('commander');
const chalk = require('chalk');
const { createProposal, listTemplates, listSavedProposals, reloadProposal, showHelp } = require('../lib/commands');
const { initializeSettings, showSettings } = require('../lib/settings');

const program = new Command();

program
	.name('proposal')
	.description('CLI tool for creating simple work proposals')
	.version('1.0.0');

program
	.command('create')
	.description('Create a new proposal')
	.option('-t, --template <template>', 'Use a specific template')
	.option('-o, --output <file>', 'Output file path')
	.option(
		'-f, --format <format>',
		'Output format (markdown, json, pdf)',
		'markdown'
	)
	.action(async (options) => {
		try {
			await createProposal(options);
		} catch (error) {
			console.error(chalk.red('Error:'), error.message);
			process.exit(1);
		}
	});

program
	.command('templates')
	.description('List available templates')
	.action(() => {
		listTemplates();
	});

program
	.command('help')
	.description('Show detailed help')
	.action(() => {
		showHelp();
	});

program
	.command('settings')
	.description('Manage your proposal settings')
	.option('-i, --init', 'Initialize settings interactively')
	.option('-s, --show', 'Show current settings')
	.action(async (options) => {
		try {
			if (options.init) {
				await initializeSettings();
			} else if (options.show) {
				await showSettings();
			} else {
				// Default to showing settings
				await showSettings();
			}
		} catch (error) {
			console.error(chalk.red('Error:'), error.message);
			process.exit(1);
		}
	});

program.parse();
