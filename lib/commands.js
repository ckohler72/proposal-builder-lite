/** @format */

const inquirer = require('inquirer');
const chalk = require('chalk');
const fs = require('fs-extra');
const path = require('path');
const { format } = require('date-fns');
const { validateProposal, generateMarkdown, generateJSON } = require('./utils');
const { generatePDF } = require('./pdf-generator');
const {
	loadSettings,
	calculateCost,
	calculateTimeline,
	formatCurrency,
} = require('./settings');

// Parse scope line items and calculate total hours
function parseScopeItems(scopeText) {
	if (!scopeText) return { items: [], totalHours: 0 };

	const lines = scopeText.split('\n').filter((line) => line.trim());
	const items = [];
	let totalHours = 0;

	lines.forEach((line, index) => {
		const trimmedLine = line.trim();
		if (trimmedLine) {
			// Try to parse "Task:Hours" format
			const colonIndex = trimmedLine.lastIndexOf(':');
			if (colonIndex > 0) {
				const task = trimmedLine.substring(0, colonIndex).trim();
				const hoursText = trimmedLine.substring(colonIndex + 1).trim();
				const hours = parseFloat(hoursText);

				if (!isNaN(hours) && hours > 0) {
					items.push({ task, hours });
					totalHours += hours;
				} else {
					// If hours parsing fails, treat as task with 0 hours
					items.push({ task: trimmedLine, hours: 0 });
				}
			} else {
				// If no colon found, treat as task with 0 hours
				items.push({ task: trimmedLine, hours: 0 });
			}
		}
	});

	return { items, totalHours };
}

const TEMPLATES_DIR = path.join(__dirname, '../templates');

// Default proposal template
const DEFAULT_TEMPLATE = {
	name: 'default',
	description: 'Standard work proposal template',
	fields: [
		{ name: 'title', label: 'Proposal Title', type: 'input', required: true },
		{
			name: 'client',
			label: 'Client/Company Name',
			type: 'input',
			required: true,
		},
		{
			name: 'projectType',
			label: 'Project Type',
			type: 'list',
			choices: [
				'Web Development',
				'Mobile App',
				'Design',
				'Consulting',
				'Other',
			],
			required: true,
		},
		{
			name: 'description',
			label: 'Project Description',
			type: 'editor',
			required: true,
		},
		{
			name: 'scope',
			label: 'Scope of Work',
			type: 'scope',
			required: true,
		},
		{ name: 'hours', label: 'Estimated Hours', type: 'number', required: true },
		{
			name: 'timeline',
			label: 'Timeline (auto-calculated)',
			type: 'input',
			required: false,
		},
		{
			name: 'budget',
			label: 'Budget (auto-calculated)',
			type: 'input',
			required: false,
		},
		{
			name: 'terms',
			label: 'Terms & Conditions',
			type: 'editor',
			required: false,
		},
	],
};

// Load available templates
async function loadTemplates() {
	try {
		const templatesPath = path.join(TEMPLATES_DIR, 'templates.json');
		if (await fs.pathExists(templatesPath)) {
			const templatesData = await fs.readJson(templatesPath);
			return [DEFAULT_TEMPLATE, ...templatesData.templates];
		}
	} catch (error) {
		console.warn(
			chalk.yellow(
				'Warning: Could not load custom templates, using default only'
			)
		);
	}
	return [DEFAULT_TEMPLATE];
}

// Create a new proposal
async function createProposal(options = {}) {
	console.log(chalk.blue.bold('\n📝 Creating New Proposal\n'));

	// Load user settings
	const settings = await loadSettings();

	// Check if settings are initialized
	if (!settings.user.name || !settings.user.rate) {
		console.log(
			chalk.yellow(
				'⚠️  Settings not initialized. Please set up your information first.'
			)
		);
		console.log(chalk.gray('Run: proposal settings --init'));
		throw new Error('Settings not initialized');
	}

	const templates = await loadTemplates();
	let selectedTemplate = DEFAULT_TEMPLATE;
	let outputFormat = 'markdown';
	let outputFile = '';

	// If options not provided, ask interactively
	if (!options.template || !options.format || !options.output) {
		const setupQuestions = [];

		// Template selection
		if (!options.template) {
			setupQuestions.push({
				name: 'template',
				message: 'Select a template:',
				type: 'list',
				choices: templates.map((t) => ({
					name: `${t.name} - ${t.description}`,
					value: t.name,
				})),
				default: settings.preferences.defaultTemplate,
			});
		}

		// Output format selection
		if (!options.format) {
			setupQuestions.push({
				name: 'format',
				message: 'Output format:',
				type: 'list',
				choices: [
					{ name: 'Markdown (.md)', value: 'markdown' },
					{ name: 'PDF (.pdf)', value: 'pdf' },
					{ name: 'JSON (.json)', value: 'json' },
				],
				default: settings.preferences.defaultFormat,
			});
		}

		// Output filename
		if (!options.output) {
			setupQuestions.push({
				name: 'filename',
				message: 'Output filename (without extension):',
				type: 'input',
				validate: (input) => {
					if (!input || input.trim() === '') {
						return 'Filename is required';
					}
					// Check for valid filename characters
					if (!/^[a-zA-Z0-9-_]+$/.test(input.trim())) {
						return 'Filename can only contain letters, numbers, hyphens, and underscores';
					}
					return true;
				},
			});
		}

		if (setupQuestions.length > 0) {
			const setupAnswers = await inquirer.prompt(setupQuestions);

			selectedTemplate = templates.find(
				(t) => t.name === (options.template || setupAnswers.template)
			);
			outputFormat = options.format || setupAnswers.format;
			outputFile =
				options.output ||
				`${setupAnswers.filename}.${
					outputFormat === 'markdown' ? 'md' : outputFormat
				}`;
		}
	} else {
		// Use provided options
		selectedTemplate = templates.find((t) => t.name === options.template);
		outputFormat = options.format;
		outputFile = options.output;
	}

	if (!selectedTemplate) {
		throw new Error(`Template '${options.template}' not found`);
	}

	console.log(chalk.green(`Using template: ${selectedTemplate.name}`));
	console.log(chalk.gray(selectedTemplate.description));
	console.log(chalk.gray(`Output format: ${outputFormat.toUpperCase()}`));
	console.log(chalk.gray(`Output file: ${outputFile}`));
	console.log(
		chalk.gray(
			`Your rate: ${formatCurrency(
				settings.user.rate,
				settings.user.currency
			)}/hour`
		)
	);

	// Collect proposal data
	const proposalData = await collectProposalData(selectedTemplate, settings);

	// Parse scope items and calculate total hours
	const scopeData = parseScopeItems(proposalData.scope);
	proposalData.scopeItems = scopeData.items;

	// Use scope total hours if available, otherwise use manual hours input
	const totalHours =
		scopeData.totalHours > 0 ? scopeData.totalHours : proposalData.hours || 0;

	// Calculate cost and timeline if hours are available
	if (totalHours > 0) {
		const costCalculation = calculateCost(
			totalHours,
			settings.user.rate,
			settings.calculations.bufferPercentage
		);
		const timelineCalculation = calculateTimeline(
			totalHours,
			settings.preferences.workingHoursPerDay,
			settings.preferences.workingDaysPerWeek
		);

		// Update proposal data with calculated values
		proposalData.budget = `${formatCurrency(
			costCalculation.totalCost,
			settings.user.currency
		)} (${formatCurrency(costCalculation.baseCost, settings.user.currency)} + ${
			costCalculation.bufferPercentage
		}% buffer)`;
		proposalData.timeline = timelineCalculation.formatted;
		proposalData.costBreakdown = costCalculation;
		proposalData.timelineBreakdown = timelineCalculation;
		proposalData.totalHours = totalHours;
	}

	// Add user information to proposal
	proposalData.userInfo = settings.user;

	// Add contact information from settings
	proposalData.contact = `${settings.user.name}\n${settings.user.email}${
		settings.user.phone ? `\n${settings.user.phone}` : ''
	}${settings.user.company ? `\n${settings.user.company}` : ''}${
		settings.user.website ? `\n${settings.user.website}` : ''
	}`;

	// Validate the data
	const validation = validateProposal(proposalData, selectedTemplate);
	if (!validation.valid) {
		throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
	}

	// Generate output
	const output = await generateOutput(proposalData, outputFormat, {
		...options,
		format: outputFormat,
		output: outputFile,
	});

	// Save to file
	const outputPath = await saveProposal(output, proposalData, {
		...options,
		format: outputFormat,
		output: outputFile,
	});

	console.log(chalk.green.bold('\n✅ Proposal created successfully!'));
	console.log(chalk.gray(`Saved to: ${outputPath}`));

	// Show cost summary
	if (proposalData.totalHours) {
		console.log(chalk.blue.bold('\n💰 Cost Summary:'));
		console.log(chalk.gray(`  Total Hours: ${proposalData.totalHours}`));

		// Show scope breakdown if available
		if (proposalData.scopeItems && proposalData.scopeItems.length > 0) {
			console.log(chalk.gray('\n  Scope Breakdown:'));
			proposalData.scopeItems.forEach((item) => {
				if (item.hours > 0) {
					console.log(chalk.gray(`    ${item.task}: ${item.hours} hours`));
				}
			});
		}

		console.log(
			chalk.gray(
				`\n  Rate: ${formatCurrency(
					settings.user.rate,
					settings.user.currency
				)}/hour`
			)
		);
		console.log(
			chalk.gray(
				`  Base Cost: ${formatCurrency(
					proposalData.costBreakdown.baseCost,
					settings.user.currency
				)}`
			)
		);
		console.log(
			chalk.gray(
				`  Buffer (${
					settings.calculations.bufferPercentage
				}%): ${formatCurrency(
					proposalData.costBreakdown.buffer,
					settings.user.currency
				)}`
			)
		);
		console.log(
			chalk.green(
				`  Total: ${formatCurrency(
					proposalData.costBreakdown.totalCost,
					settings.user.currency
				)}`
			)
		);
	}
}

// Collect scope items interactively
async function collectScopeItems() {
	const scopeItems = [];
	let addMore = true;

	console.log(chalk.blue.bold('\n📋 Adding Scope Items\n'));
	console.log(
		chalk.gray('Enter tasks with estimated hours. You can add multiple tasks.')
	);

	while (addMore) {
		const taskQuestion = {
			name: 'task',
			message: `Task ${scopeItems.length + 1} name:`,
			type: 'input',
			validate: (input) => {
				if (!input || input.trim() === '') {
					return 'Task name is required';
				}
				return true;
			},
		};

		const hoursQuestion = {
			name: 'hours',
			message: 'Estimated hours:',
			type: 'number',
			validate: (input) => {
				if (!input || input <= 0) {
					return 'Hours must be greater than 0';
				}
				return true;
			},
		};

		const taskAnswers = await inquirer.prompt([taskQuestion, hoursQuestion]);

		scopeItems.push({
			task: taskAnswers.task.trim(),
			hours: taskAnswers.hours,
		});

		console.log(
			chalk.green(`✅ Added: ${taskAnswers.task} (${taskAnswers.hours} hours)`)
		);

		const continueQuestion = {
			name: 'continue',
			message: 'Add another task?',
			type: 'confirm',
			default: true,
		};

		const continueAnswer = await inquirer.prompt([continueQuestion]);
		addMore = continueAnswer.continue;
	}

	// Convert scope items back to text format for compatibility
	const scopeText = scopeItems
		.map((item) => `${item.task}: ${item.hours}`)
		.join('\n');

	return { scopeItems, scopeText };
}

// Edit existing scope items interactively
async function editScopeItems(existingItems = []) {
	let scopeItems = [...existingItems];
	let editing = true;

	console.log(chalk.blue.bold('\n📋 Editing Scope Items\n'));

	while (editing) {
		// Show current items
		console.log(chalk.yellow('Current scope items:'));
		if (scopeItems.length === 0) {
			console.log(chalk.gray('  No items yet.'));
		} else {
			scopeItems.forEach((item, index) => {
				console.log(
					chalk.gray(`  ${index + 1}. ${item.task}: ${item.hours} hours`)
				);
			});
		}

		// Create choices for actions
		const choices = [
			{ name: 'Add new task', value: 'add' },
			{ name: 'Done editing', value: 'done' },
		];

		// Add edit options for existing items
		scopeItems.forEach((item, index) => {
			choices.splice(-1, 0, {
				name: `Edit: ${item.task} (${item.hours} hours)`,
				value: `edit_${index}`,
			});
		});

		// Add delete options for existing items
		scopeItems.forEach((item, index) => {
			choices.splice(-1, 0, {
				name: `Delete: ${item.task}`,
				value: `delete_${index}`,
			});
		});

		const actionQuestion = {
			name: 'action',
			message: 'What would you like to do?',
			type: 'list',
			choices: choices,
		};

		const actionAnswer = await inquirer.prompt([actionQuestion]);

		if (actionAnswer.action === 'done') {
			editing = false;
		} else if (actionAnswer.action === 'add') {
			// Add new task
			const taskQuestion = {
				name: 'task',
				message: 'Task name:',
				type: 'input',
				validate: (input) => {
					if (!input || input.trim() === '') {
						return 'Task name is required';
					}
					return true;
				},
			};

			const hoursQuestion = {
				name: 'hours',
				message: 'Estimated hours:',
				type: 'number',
				validate: (input) => {
					if (!input || input <= 0) {
						return 'Hours must be greater than 0';
					}
					return true;
				},
			};

			const taskAnswers = await inquirer.prompt([taskQuestion, hoursQuestion]);

			scopeItems.push({
				task: taskAnswers.task.trim(),
				hours: taskAnswers.hours,
			});

			console.log(
				chalk.green(
					`✅ Added: ${taskAnswers.task} (${taskAnswers.hours} hours)`
				)
			);
		} else if (actionAnswer.action.startsWith('edit_')) {
			// Edit existing task
			const index = parseInt(actionAnswer.action.split('_')[1]);
			const item = scopeItems[index];

			const editQuestions = [
				{
					name: 'task',
					message: 'Task name:',
					type: 'input',
					default: item.task,
					validate: (input) => {
						if (!input || input.trim() === '') {
							return 'Task name is required';
						}
						return true;
					},
				},
				{
					name: 'hours',
					message: 'Estimated hours:',
					type: 'number',
					default: item.hours,
					validate: (input) => {
						if (!input || input <= 0) {
							return 'Hours must be greater than 0';
						}
						return true;
					},
				},
			];

			const editAnswers = await inquirer.prompt(editQuestions);

			scopeItems[index] = {
				task: editAnswers.task.trim(),
				hours: editAnswers.hours,
			};

			console.log(
				chalk.green(
					`✅ Updated: ${editAnswers.task} (${editAnswers.hours} hours)`
				)
			);
		} else if (actionAnswer.action.startsWith('delete_')) {
			// Delete task
			const index = parseInt(actionAnswer.action.split('_')[1]);
			const item = scopeItems[index];

			const confirmQuestion = {
				name: 'confirm',
				message: `Are you sure you want to delete "${item.task}"?`,
				type: 'confirm',
				default: false,
			};

			const confirmAnswer = await inquirer.prompt([confirmQuestion]);

			if (confirmAnswer.confirm) {
				scopeItems.splice(index, 1);
				console.log(chalk.red(`❌ Deleted: ${item.task}`));
			}
		}
	}

	// Convert scope items back to text format for compatibility
	const scopeText = scopeItems
		.map((item) => `${item.task}: ${item.hours}`)
		.join('\n');

	return { scopeItems, scopeText };
}

// Collect proposal data through interactive prompts
async function collectProposalData(template, settings) {
	const questions = template.fields
		.filter((field) => field.type !== 'scope')
		.map((field) => {
			const question = {
				name: field.name,
				message: field.label,
				type: field.type,
				validate: field.required
					? (input) => {
							if (!input || input.trim() === '') {
								return `${field.label} is required`;
							}
							return true;
					  }
					: undefined,
			};

			if (field.choices) {
				question.choices = field.choices;
			}

			// Special handling for calculated fields
			if (field.name === 'timeline' || field.name === 'budget') {
				question.when = (answers) => {
					// Only show these fields if hours are provided
					return answers.hours && answers.hours > 0;
				};
			}

			// Convert editor type to input for better compatibility
			if (field.type === 'editor') {
				question.type = 'input';
				question.message = `${field.label} (you can use \\n for line breaks):`;
			}

			return question;
		});

	const answers = await inquirer.prompt(questions);

	// Handle scope items interactively for scope fields
	const scopeFields = template.fields.filter((field) => field.type === 'scope');
	for (const scopeField of scopeFields) {
		const scopeData = await editScopeItems([]);
		answers[scopeField.name] = scopeData.scopeText;
		answers.scopeItems = scopeData.scopeItems;
	}

	// Add metadata
	answers.createdAt = new Date();
	answers.template = template.name;

	return answers;
}

// Generate output based on format
async function generateOutput(data, format, options = {}) {
	switch (format.toLowerCase()) {
		case 'json':
			return generateJSON(data);
		case 'pdf':
			// For PDF, we need to handle the file generation directly
			return null; // Will be handled in saveProposal
		case 'markdown':
		default:
			return generateMarkdown(data);
	}
}

// Save proposal to file
async function saveProposal(output, data, options) {
	let filename;

	if (options.output) {
		filename = options.output;
	} else {
		const timestamp = format(new Date(), 'yyyy-MM-dd');
		const safeTitle = data.title.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
		const extension =
			options.format === 'json'
				? 'json'
				: options.format === 'pdf'
				? 'pdf'
				: 'md';
		filename = `proposal-${safeTitle}-${timestamp}.${extension}`;
	}

	// Ensure filename is in files directory
	const filesDir = path.join(__dirname, '../files');
	await fs.ensureDir(filesDir);

	const outputPath = path.join(filesDir, filename);

	// Handle PDF generation separately
	if (options.format === 'pdf') {
		await generatePDF(data, outputPath);
	} else {
		await fs.writeFile(outputPath, output);
	}

	// Save proposal data for future reloading
	const dataFilename = filename.replace(/\.[^/.]+$/, '.data.json');
	const dataPath = path.join(filesDir, dataFilename);

	// Prepare data for saving (remove any functions or circular references)
	const saveData = {
		...data,
		metadata: {
			createdAt: data.createdAt,
			template: data.template,
			version: '1.0.0',
			savedAt: new Date().toISOString(),
		},
	};

	await fs.writeJson(dataPath, saveData, { spaces: 2 });

	return outputPath;
}

// List available templates
function listTemplates() {
	console.log(chalk.blue.bold('\n📋 Available Templates\n'));

	loadTemplates().then((templates) => {
		templates.forEach((template) => {
			console.log(chalk.green(`• ${template.name}`));
			console.log(chalk.gray(`  ${template.description}`));
			console.log(chalk.gray(`  Fields: ${template.fields.length}`));
			console.log('');
		});
	});
}

// List saved proposals
async function listSavedProposals() {
	const filesDir = path.join(__dirname, '../files');

	try {
		if (!(await fs.pathExists(filesDir))) {
			console.log(chalk.yellow('No saved proposals found.'));
			return;
		}

		const files = await fs.readdir(filesDir);
		const dataFiles = files.filter((file) => file.endsWith('.data.json'));

		if (dataFiles.length === 0) {
			console.log(chalk.yellow('No saved proposals found.'));
			return;
		}

		console.log(chalk.blue.bold('\n📁 Saved Proposals\n'));

		for (const dataFile of dataFiles) {
			try {
				const dataPath = path.join(filesDir, dataFile);
				const data = await fs.readJson(dataPath);

				const baseName = dataFile.replace('.data.json', '');
				const outputFiles = files.filter(
					(f) => f.startsWith(baseName) && !f.endsWith('.data.json')
				);

				console.log(chalk.green(`• ${data.title || baseName}`));
				console.log(chalk.gray(`  Client: ${data.client || 'N/A'}`));
				console.log(chalk.gray(`  Template: ${data.template || 'N/A'}`));
				console.log(
					chalk.gray(
						`  Created: ${
							data.metadata?.createdAt
								? new Date(data.metadata.createdAt).toLocaleDateString()
								: 'N/A'
						}`
					)
				);
				console.log(chalk.gray(`  Files: ${outputFiles.join(', ')}`));
				console.log(chalk.gray(`  Data file: ${dataFile}`));
				console.log('');
			} catch (error) {
				console.log(chalk.red(`• Error reading ${dataFile}`));
			}
		}
	} catch (error) {
		console.error(chalk.red('Error listing saved proposals:'), error.message);
	}
}

// Interactive proposal selection and reload
async function reloadProposalInteractive() {
	const filesDir = path.join(__dirname, '../files');

	try {
		if (!(await fs.pathExists(filesDir))) {
			console.log(chalk.yellow('No saved proposals found.'));
			return;
		}

		const files = await fs.readdir(filesDir);
		const dataFiles = files.filter((file) => file.endsWith('.data.json'));

		if (dataFiles.length === 0) {
			console.log(chalk.yellow('No saved proposals found.'));
			return;
		}

		// Create choices for selection
		const choices = [];
		for (const dataFile of dataFiles) {
			try {
				const dataPath = path.join(filesDir, dataFile);
				const data = await fs.readJson(dataPath);

				const baseName = dataFile.replace('.data.json', '');
				const outputFiles = files.filter(
					(f) => f.startsWith(baseName) && !f.endsWith('.data.json')
				);

				choices.push({
					name: `${data.title || baseName} (${data.client || 'N/A'}) - ${
						data.metadata?.createdAt
							? new Date(data.metadata.createdAt).toLocaleDateString()
							: 'N/A'
					}`,
					value: dataFile,
				});
			} catch (error) {
				choices.push({
					name: `${dataFile} (Error reading file)`,
					value: dataFile,
				});
			}
		}

		const selectionQuestion = {
			name: 'selectedFile',
			message: 'Select a proposal to edit:',
			type: 'list',
			choices: choices,
		};

		const selectionAnswer = await inquirer.prompt([selectionQuestion]);
		await reloadProposal(selectionAnswer.selectedFile);
	} catch (error) {
		console.error(chalk.red('Error in interactive reload:'), error.message);
	}
}

// Reload and modify a saved proposal
async function reloadProposal(dataFilename) {
	const filesDir = path.join(__dirname, '../files');
	const dataPath = path.join(filesDir, dataFilename);

	try {
		if (!(await fs.pathExists(dataPath))) {
			throw new Error(`Proposal data file not found: ${dataFilename}`);
		}

		const savedData = await fs.readJson(dataPath);
		console.log(
			chalk.blue.bold(`\n📝 Reloading Proposal: ${savedData.title}\n`)
		);

		// Load settings
		const settings = await loadSettings();

		// Load templates
		const templates = await loadTemplates();
		const template =
			templates.find((t) => t.name === savedData.template) || DEFAULT_TEMPLATE;

		console.log(chalk.green(`Template: ${template.name}`));
		console.log(chalk.gray(template.description));

		// Ask what to do
		const actionQuestion = {
			name: 'action',
			message: 'What would you like to do?',
			type: 'list',
			choices: [
				{ name: 'Edit proposal content', value: 'modify' },
				{
					name: 'Regenerate with same data (different format/filename)',
					value: 'regenerate',
				},
				{ name: 'Edit scope items only', value: 'scope' },
				{ name: 'Cancel', value: 'cancel' },
			],
		};

		const actionAnswer = await inquirer.prompt([actionQuestion]);

		if (actionAnswer.action === 'cancel') {
			console.log(chalk.gray('Operation cancelled.'));
			return;
		}

		let proposalData = { ...savedData };

		if (actionAnswer.action === 'modify') {
			// Collect new proposal data
			proposalData = await collectProposalData(template, settings);

			// Preserve original metadata
			proposalData.metadata = savedData.metadata;
			proposalData.metadata.modifiedAt = new Date().toISOString();
		} else if (actionAnswer.action === 'scope') {
			// Edit scope items only
			const scopeData = await editScopeItems(savedData.scopeItems || []);
			proposalData = { ...savedData };
			proposalData.scope = scopeData.scopeText;
			proposalData.scopeItems = scopeData.scopeItems;

			// Preserve original metadata
			proposalData.metadata = savedData.metadata;
			proposalData.metadata.modifiedAt = new Date().toISOString();
		}

		// Recalculate costs and timeline if needed
		if (proposalData.scopeItems && proposalData.scopeItems.length > 0) {
			const totalHours = proposalData.scopeItems.reduce(
				(sum, item) => sum + (item.hours || 0),
				0
			);

			if (totalHours > 0) {
				const costCalculation = calculateCost(
					totalHours,
					settings.user.rate,
					settings.calculations.bufferPercentage
				);
				const timelineCalculation = calculateTimeline(
					totalHours,
					settings.preferences.workingHoursPerDay,
					settings.preferences.workingDaysPerWeek
				);

				proposalData.budget = `${formatCurrency(
					costCalculation.totalCost,
					settings.user.currency
				)} (${formatCurrency(
					costCalculation.baseCost,
					settings.user.currency
				)} + ${costCalculation.bufferPercentage}% buffer)`;
				proposalData.timeline = timelineCalculation.formatted;
				proposalData.costBreakdown = costCalculation;
				proposalData.timelineBreakdown = timelineCalculation;
				proposalData.totalHours = totalHours;
			}
		}

		// Ask for output format and filename
		const outputQuestions = [
			{
				name: 'format',
				message: 'Output format:',
				type: 'list',
				choices: [
					{ name: 'Markdown (.md)', value: 'markdown' },
					{ name: 'PDF (.pdf)', value: 'pdf' },
					{ name: 'JSON (.json)', value: 'json' },
				],
				default: 'markdown',
			},
			{
				name: 'filename',
				message: 'Output filename (without extension):',
				type: 'input',
				default: savedData.title
					? savedData.title.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()
					: 'proposal',
				validate: (input) => {
					if (!input || input.trim() === '') {
						return 'Filename is required';
					}
					if (!/^[a-zA-Z0-9-_]+$/.test(input.trim())) {
						return 'Filename can only contain letters, numbers, hyphens, and underscores';
					}
					return true;
				},
			},
		];

		const outputAnswers = await inquirer.prompt(outputQuestions);
		const outputFile = `${outputAnswers.filename}.${
			outputAnswers.format === 'markdown' ? 'md' : outputAnswers.format
		}`;

		// Generate and save
		const output = await generateOutput(proposalData, outputAnswers.format, {
			format: outputAnswers.format,
			output: outputFile,
		});

		const outputPath = await saveProposal(output, proposalData, {
			format: outputAnswers.format,
			output: outputFile,
		});

		console.log(chalk.green.bold('\n✅ Proposal regenerated successfully!'));
		console.log(chalk.gray(`Saved to: ${outputPath}`));
	} catch (error) {
		console.error(chalk.red('Error reloading proposal:'), error.message);
	}
}

// Show detailed help
function showHelp() {
	console.log(chalk.blue.bold('\n📖 Proposal CLI Help\n'));

	console.log(chalk.yellow('Commands:'));
	console.log('  create     Create a new proposal');
	console.log('  templates  List available templates');
	console.log('  list       List saved proposals');
	console.log('  edit       Edit an existing proposal');
	console.log('  reload     Reload and modify a saved proposal');
	console.log('  settings   Manage your proposal settings');
	console.log('  help       Show this help message');

	console.log(chalk.yellow('\nOptions for create command:'));
	console.log('  -t, --template <name>  Use a specific template');
	console.log('  -o, --output <file>    Output file path');
	console.log('  -f, --format <format>  Output format (markdown, json, pdf)');

	console.log(chalk.yellow('\nExamples:'));
	console.log('  proposal settings --init    Initialize your settings');
	console.log('  proposal settings --show    Show current settings');
	console.log('  proposal create             Create a new proposal');
	console.log('  proposal create -f pdf      Create PDF proposal');
	console.log('  proposal list               List saved proposals');
	console.log('  proposal edit               Edit an existing proposal');
	console.log('  proposal reload -f file     Reload specific proposal');
	console.log('  proposal templates          List available templates');

	console.log(chalk.yellow('\nScope of Work:'));
	console.log('  You will be prompted to add tasks interactively:');
	console.log('  - Enter task name');
	console.log('  - Enter estimated hours');
	console.log('  - Choose to add more tasks or finish');
	console.log(
		'  - Hours will be automatically calculated and used for cost/timeline'
	);
}

module.exports = {
	createProposal,
	listTemplates,
	listSavedProposals,
	reloadProposal,
	reloadProposalInteractive,
	showHelp,
};
