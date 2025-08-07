# StrayCare

StrayCare is a community-driven web application designed to bring structure, visibility, and compassion to the care of stray animals sharing our cities. By logging every feeding event, vaccination, and volunteer action, StrayCare ensures no animal is left behind and empowers communities to collaborate effectively.

## Features

### 🐾 Animal Management
- **Animal Registration**: Add stray animals with detailed information including breed, age, sex, location, and special characteristics (training status for dogs, declawing/ear-tipping for cats)
- **Animal Profiles**: Comprehensive profiles showing location, feeding history, vaccination records, and care status
- **Location-Based Tracking**: Uses Plus Code location system for precise animal tracking across neighborhoods

### 👥 Volunteer Community
- **User Registration & Authentication**: Secure volunteer registration and login system
- **Community Organization**: Join local communities based on geographic areas
- **Volunteer Filtering**: Advanced filtering to find volunteers by activity level and species expertise
- **Authorization System**: Role-based access to ensure volunteers can only manage animals in their assigned areas

### 🍽️ Feeding Management
- **Feeding Event Logging**: Record feeding events with dates, notes, and volunteer information
- **Feeding History**: Track complete feeding history for each animal with volunteer attribution
- **Real-time Updates**: See when animals were last fed and by whom

### 💉 Vaccination Tracking
- **Vaccination Records**: Comprehensive vaccination tracking with vaccine types, dosages, and veterinarian information
- **Veterinarian Database**: Maintain records of participating veterinarians
- **Vaccination Analysis**: Identify under-vaccinated animals and track vaccination compliance

### 📊 Community Analytics
- **Activity Monitoring**: Track volunteer activity and animal care statistics
- **Data Filtering**: Filter animals and volunteers by various criteria (activity level, vaccination status, species)
- **Community Insights**: View community-specific data and volunteer performance

## Technology Stack

- **Backend**: Node.js with Express.js
- **Database**: Oracle Database with complex relational schema
- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **Authentication**: Cookie-based session management
- **Location System**: Plus Code integration for precise geographic tracking

## Database Schema

The application uses a comprehensive Oracle database schema with the following key entities:
- **Animals**: Dogs and cats with breed-specific attributes
- **Volunteers**: Community members with location mappings
- **Communities**: Geographic-based volunteer groups
- **Feeding Events**: Timestamped feeding records
- **Vaccination Records**: Complete vaccination history
- **Locations**: Plus Code-based geographic system
- **Veterinarians**: Healthcare provider information

## Project Structure

```
app/
├── server.js                 # Main Express server
├── appController.js          # API route handlers
├── appService.js            # Database service layer
├── sessionCache.js          # Session management
├── plusCodeUtils.js         # Location utilities
├── init_db.sql             # Database initialization script
├── package.json            # Dependencies
├── public/                 # Frontend assets
│   ├── home.html          # Main dashboard
│   ├── animal.html        # Animal profile page
│   ├── community.html     # Community page
│   ├── login.html         # Authentication
│   ├── *.js              # Page-specific scripts
│   └── styles.css        # Global styles
├── scripts/               # Setup scripts
│   ├── mac/              # macOS setup
│   └── win/              # Windows setup
└── utils/
    └── envUtil.js        # Environment utilities
```

## Usage

### Getting Started
1. **Register**: Create a volunteer account with your name and phone number
2. **Login**: Use your volunteer ID and name to access the system
3. **Join Communities**: Connect with local animal care communities
4. **Add Animals**: Register stray animals in your area with detailed information

### Managing Animals
- **View Animals**: See all animals in your assigned locations
- **Update Information**: Edit animal details, age, sex, and descriptions
- **Log Feeding**: Record feeding events with optional notes
- **Track Vaccinations**: Add vaccination records with veterinarian information

### Community Features
- **Browse Communities**: View active communities in your area
- **Filter Data**: Use advanced filters to find specific volunteers or animals
- **Monitor Activity**: Track community engagement and animal care statistics

## API Endpoints

### Authentication
- `POST /attempt-login` - User authentication
- `GET /volunteer-info` - Get current user information
- `POST /logout` - User logout

### Animal Management
- `GET /animals` - Get animals for volunteer
- `GET /animal/:id` - Get animal profile
- `POST /add-animal` - Register new animal
- `POST /animal/:id/edit` - Update animal information
- `POST /animal/:id/add-feeding` - Log feeding event
- `POST /animal/:id/add-vaccine` - Add vaccination record

### Community Features
- `GET /communities` - Get volunteer communities
- `POST /join-community` - Join a community
- `POST /leave-community` - Leave a community
- `GET /api/community/:id/info` - Community information
- `GET /api/community/:id/volunteers` - Community volunteers
- `GET /api/community/:id/animals` - Community animals

## Contributing

This project was developed as part of CPSC 304 (Introduction to Relational Databases) and demonstrates advanced database design, complex SQL queries, and full-stack web development with Oracle integration.

## License

ISC License - Educational project for CPSC 304
