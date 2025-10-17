<!-- @format -->

# Proposal CLI

A simple Node.js CLI tool for creating professional work proposals with customizable templates and multiple output formats.

## Features

- 🎯 **Interactive prompts** for easy proposal creation
- 📋 **Multiple templates** for different project types
- 📄 **Multiple output formats** (Markdown, JSON, PDF)
- ✅ **Input validation** to ensure all required fields are filled
- 🎨 **Beautiful CLI interface** with colors and formatting
- 🔧 **Extensible template system** for custom workflows
- ⚙️ **User settings management** with personal information and rates
- 💰 **Automatic cost calculation** based on hours and hourly rate
- 📅 **Timeline calculation** based on working hours and days

## Installation

1. Clone or download this repository
2. Install dependencies:

   ```bash
   npm install
   ```

3. Make the CLI globally available (optional):
   ```bash
   npm link
   ```

## Usage

### Basic Commands

```bash
# Create a new proposal (interactive)
proposal create

# List available templates
proposal templates

# Show help
proposal help
```

### Advanced Usage

```bash
# Create proposal with specific template
proposal create -t web-development

# Output in JSON format
proposal create -f json

# Output in PDF format
proposal create -f pdf

# Specify output file
proposal create -o my-proposal.md

# Combine options
proposal create -t design -f pdf -o design-proposal.pdf
```

## Available Templates

### Default Template

A general-purpose template suitable for most work proposals.

### Web Development Template (`web-development`)

Specialized for web development projects with fields for:

- Technologies used
- Hosting & maintenance
- API development specifics

### Design Template (`design`)

Perfect for design projects with fields for:

- Target audience
- Number of revisions
- File formats provided

### Consulting Template (`consulting`)

Ideal for consulting projects with fields for:

- Project objectives
- Methodology
- Success metrics

## Template Structure

Templates are defined in JSON format in the `templates/templates.json` file. Each template includes:

- `name`: Unique identifier
- `description`: Human-readable description
- `fields`: Array of form fields with properties:
  - `name`: Field identifier
  - `label`: Display label
  - `type`: Input type (`input`, `list`, `editor`)
  - `required`: Boolean indicating if field is required
  - `choices`: Array of options for `list` type fields

## Output Formats

### Markdown

Creates a well-formatted markdown document suitable for:

- Client presentations
- Documentation
- Version control

### JSON

Generates structured JSON data perfect for:

- API integration
- Data processing
- Custom formatting

### PDF

Creates professional PDF documents ideal for:

- Client presentations
- Formal submissions
- Print-ready documents
- Email attachments

## Examples

### Creating a Web Development Proposal

```bash
proposal create -t web-development
```

This will prompt you for:

- Project title
- Client name
- Project type (Website, Web Application, etc.)
- Project description
- Technologies used
- Scope of work
- Timeline
- Budget range
- Key deliverables
- Hosting & maintenance details
- Terms & conditions
- Contact information

### Output Example (Markdown)

```markdown
# E-commerce Website Redesign

**Client:** Acme Corp  
**Project Type:** E-commerce  
**Created:** 12/15/2023  
**Template:** web-development

---

## Project Description

Complete redesign of existing e-commerce platform...

## Scope of Work

- Frontend redesign using React
- Backend API optimization
- Payment integration
- SEO improvements

## Timeline

6-8 weeks

## Budget Range

$15,000 - $20,000

## Key Deliverables

- Responsive website
- Admin dashboard
- Payment system integration
- Documentation

---

## Contact Information

john@example.com | (555) 123-4567

---

_This proposal was generated on 12/15/2023 using the Proposal CLI tool._
```

## Customization

### Adding Custom Templates

1. Edit `templates/templates.json`
2. Add your template following the existing structure
3. Restart the CLI to use your new template

### Modifying Field Types

Supported field types:

- `input`: Single-line text input
- `list`: Multiple choice selection
- `editor`: Multi-line text input (opens system editor)

## Requirements

- Node.js 14.0.0 or higher
- npm or yarn package manager

## Dependencies

- `commander`: CLI framework
- `inquirer`: Interactive prompts
- `chalk`: Terminal colors
- `fs-extra`: File system utilities
- `date-fns`: Date formatting
- `puppeteer`: PDF generation
- `marked`: Markdown to HTML conversion

## License

MIT License - feel free to use and modify as needed.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## Support

For issues or questions, please create an issue in the repository or contact the maintainer.
