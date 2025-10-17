/** @format */

const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');
const inquirer = require('inquirer');

const SETTINGS_FILE = path.join(__dirname, '../settings.json');

// Default settings structure
const DEFAULT_SETTINGS = {
	user: {
		name: '',
		email: '',
		phone: '',
		company: '',
		address: '',
		website: '',
		rate: 0, // hourly rate
		currency: 'USD',
	},
	preferences: {
		defaultTemplate: 'default',
		defaultFormat: 'markdown',
		workingHoursPerDay: 8,
		workingDaysPerWeek: 5,
		includeTerms: true,
		includeContact: true,
	},
	calculations: {
		bufferPercentage: 20, // 20% buffer for estimates
		minimumHours: 1,
		maximumHours: 1000,
	},
};

// Load settings from file
async function loadSettings() {
	try {
		if (await fs.pathExists(SETTINGS_FILE)) {
			const settings = await fs.readJson(SETTINGS_FILE);
			// Merge with defaults to ensure all fields exist
			return mergeSettings(DEFAULT_SETTINGS, settings);
		}
	} catch (error) {
		console.warn(chalk.yellow('Warning: Could not load settings file'));
	}
	return DEFAULT_SETTINGS;
}

// Save settings to file
async function saveSettings(settings) {
	try {
		await fs.writeJson(SETTINGS_FILE, settings, { spaces: 2 });
		return true;
	} catch (error) {
		console.error(chalk.red('Error saving settings:'), error.message);
		return false;
	}
}

// Merge settings with defaults
function mergeSettings(defaults, userSettings) {
	const merged = JSON.parse(JSON.stringify(defaults));

	// Deep merge user settings
	for (const section in userSettings) {
		if (merged[section] && typeof merged[section] === 'object') {
			merged[section] = { ...merged[section], ...userSettings[section] };
		}
	}

	return merged;
}

// Initialize settings interactively
async function initializeSettings() {
	console.log(
		chalk.blue.bold('\n⚙️  Setting up your proposal configuration\n')
	);

	const questions = [
		{
			name: 'name',
			message: 'Your full name:',
			type: 'input',
			validate: (input) => (input.trim() ? true : 'Name is required'),
		},
		{
			name: 'email',
			message: 'Your email address:',
			type: 'input',
			validate: (input) => {
				const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
				return emailRegex.test(input)
					? true
					: 'Please enter a valid email address';
			},
		},
		{
			name: 'phone',
			message: 'Your phone number:',
			type: 'input',
		},
		{
			name: 'company',
			message: 'Your company name:',
			type: 'input',
		},
		{
			name: 'website',
			message: 'Your website:',
			type: 'input',
		},
		{
			name: 'rate',
			message: 'Your hourly rate ($):',
			type: 'number',
			validate: (input) => (input > 0 ? true : 'Rate must be greater than 0'),
		},
		{
			name: 'currency',
			message: 'Currency:',
			type: 'list',
			choices: ['USD', 'EUR', 'GBP', 'CAD', 'AUD'],
			default: 'USD',
		},
		{
			name: 'workingHoursPerDay',
			message: 'Working hours per day:',
			type: 'number',
			default: 8,
			validate: (input) =>
				input > 0 && input <= 24 ? true : 'Must be between 1 and 24',
		},
		{
			name: 'workingDaysPerWeek',
			message: 'Working days per week:',
			type: 'number',
			default: 5,
			validate: (input) =>
				input > 0 && input <= 7 ? true : 'Must be between 1 and 7',
		},
	];

	const answers = await inquirer.prompt(questions);

	const settings = {
		user: {
			name: answers.name,
			email: answers.email,
			phone: answers.phone,
			company: answers.company,
			website: answers.website,
			rate: answers.rate,
			currency: answers.currency,
		},
		preferences: {
			...DEFAULT_SETTINGS.preferences,
			workingHoursPerDay: answers.workingHoursPerDay,
			workingDaysPerWeek: answers.workingDaysPerWeek,
		},
		calculations: DEFAULT_SETTINGS.calculations,
	};

	const saved = await saveSettings(settings);
	if (saved) {
		console.log(chalk.green.bold('\n✅ Settings saved successfully!'));
		console.log(chalk.gray(`Settings file: ${SETTINGS_FILE}`));
	}

	return settings;
}

// Calculate cost based on hours and rate
function calculateCost(hours, rate, bufferPercentage = 20) {
	const baseCost = hours * rate;
	const buffer = (baseCost * bufferPercentage) / 100;
	const totalCost = baseCost + buffer;

	return {
		baseCost,
		buffer,
		totalCost,
		hours,
		rate,
		bufferPercentage,
	};
}

// Calculate timeline based on hours
function calculateTimeline(
	hours,
	workingHoursPerDay = 8,
	workingDaysPerWeek = 5
) {
	const totalDays = Math.ceil(hours / workingHoursPerDay);
	const totalWeeks = Math.ceil(totalDays / workingDaysPerWeek);

	// Format timeline
	let timeline = '';
	if (totalWeeks > 1) {
		timeline = `${totalWeeks} week${totalWeeks > 1 ? 's' : ''}`;
		if (totalDays % (workingDaysPerWeek * totalWeeks) > 0) {
			const remainingDays = totalDays - workingDaysPerWeek * (totalWeeks - 1);
			timeline += ` and ${remainingDays} day${remainingDays > 1 ? 's' : ''}`;
		}
	} else {
		timeline = `${totalDays} day${totalDays > 1 ? 's' : ''}`;
	}

	return {
		hours,
		totalDays,
		totalWeeks,
		formatted: timeline,
		workingHoursPerDay,
		workingDaysPerWeek,
	};
}

// Format currency
function formatCurrency(amount, currency = 'USD') {
	return new Intl.NumberFormat('en-US', {
		style: 'currency',
		currency: currency,
	}).format(amount);
}

// Show current settings
async function showSettings() {
	const settings = await loadSettings();

	console.log(chalk.blue.bold('\n⚙️  Current Settings\n'));

	console.log(chalk.yellow('👤 User Information:'));
	console.log(`  Name: ${settings.user.name || 'Not set'}`);
	console.log(`  Email: ${settings.user.email || 'Not set'}`);
	console.log(`  Phone: ${settings.user.phone || 'Not set'}`);
	console.log(`  Company: ${settings.user.company || 'Not set'}`);
	console.log(`  Website: ${settings.user.website || 'Not set'}`);
	console.log(
		`  Rate: ${formatCurrency(settings.user.rate, settings.user.currency)}/hour`
	);

	console.log(chalk.yellow('\n🔧 Preferences:'));
	console.log(`  Default Template: ${settings.preferences.defaultTemplate}`);
	console.log(`  Default Format: ${settings.preferences.defaultFormat}`);
	console.log(
		`  Working Hours/Day: ${settings.preferences.workingHoursPerDay}`
	);
	console.log(
		`  Working Days/Week: ${settings.preferences.workingDaysPerWeek}`
	);

	console.log(chalk.yellow('\n💰 Calculations:'));
	console.log(
		`  Buffer Percentage: ${settings.calculations.bufferPercentage}%`
	);
	console.log(`  Min Hours: ${settings.calculations.minimumHours}`);
	console.log(`  Max Hours: ${settings.calculations.maximumHours}`);
}

module.exports = {
	loadSettings,
	saveSettings,
	initializeSettings,
	calculateCost,
	calculateTimeline,
	formatCurrency,
	showSettings,
	DEFAULT_SETTINGS,
};
