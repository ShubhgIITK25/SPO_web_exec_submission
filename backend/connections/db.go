package connections

import (
	"fmt"
	"log"
	"os"
	"time"

	"github.com/spf13/viper"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

// Global database handle
var DB *gorm.DB

// User model - Stores Login Info
type User struct {
	ID           uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	Username     string    `gorm:"type:varchar(50);uniqueIndex;not null" json:"username"`
	PasswordHash string    `gorm:"not null" json:"-"`
	Role         string    `gorm:"type:varchar(20);not null" json:"role"` // "student", "domain_admin", "master_admin"
	Domain       string    `gorm:"type:varchar(10)" json:"domain"`        // "GnS", "AnC", "SnT", "MnC" (for domain admins)
	CreatedAt    time.Time `json:"created_at"`
}

// Achievement model - Stores Achievements/Verification Requests
type Achievement struct {
	ID          uint       `gorm:"primaryKey;autoIncrement" json:"id"`
	StudentID   uint       `gorm:"not null" json:"student_id"`
	Student     User       `gorm:"foreignKey:StudentID;constraint:OnDelete:CASCADE" json:"student"`
	Title       string     `gorm:"type:varchar(150);not null" json:"title"`
	Domain      string     `gorm:"type:varchar(10);not null" json:"domain"` // "GnS", "AnC", "SnT", "MnC"
	Description string     `gorm:"type:text;not null" json:"description"`
	Date        string     `gorm:"type:varchar(10);not null" json:"date"` // "YYYY-MM-DD"
	ProofLink   string     `gorm:"type:text;not null" json:"proof_link"`
	Status      string     `gorm:"type:varchar(20);default:'pending'" json:"status"` // "pending", "approved", "rejected"
	Remarks     string     `gorm:"type:text;default:''" json:"remarks"`
	ReviewedBy  *uint      `json:"reviewed_by,omitempty"`
	Reviewer    *User      `gorm:"foreignKey:ReviewedBy" json:"reviewer,omitempty"`
	ReviewedAt  *time.Time `json:"reviewed_at,omitempty"`
	CreatedAt   time.Time  `json:"created_at"`
}

type Config struct {
	Database struct {
		Host     string `mapstructure:"host"`
		Port     int    `mapstructure:"port"`
		User     string `mapstructure:"user"`
		Password string `mapstructure:"password"`
		DBName   string `mapstructure:"dbname"`
		SSLMode  string `mapstructure:"sslmode"`
	} `mapstructure:"database"`
	Server struct {
		Port int `mapstructure:"port"`
	} `mapstructure:"server"`
}

func InitDB() (*gorm.DB, Config, error) {
	var cfg Config

	// Set up Viper to read secret.yml
	viper.SetConfigFile("secret.yml")
	viper.AddConfigPath(".")

	// Set default values in case secret.yml is missing/empty
	viper.SetDefault("database.host", "localhost")
	viper.SetDefault("database.port", 5432)
	viper.SetDefault("database.user", "postgres")
	viper.SetDefault("database.password", "password")
	viper.SetDefault("database.dbname", "student_portal")
	viper.SetDefault("database.sslmode", "disable")
	viper.SetDefault("server.port", 8080)

	if err := viper.ReadInConfig(); err != nil {
		log.Println("No secret.yml configuration file found or it is empty. Using environment variables or default values.")
	}

	// Environment variable overrides
	if host := os.Getenv("DB_HOST"); host != "" {
		viper.Set("database.host", host)
	}
	if port := os.Getenv("DB_PORT"); port != "" {
		viper.Set("database.port", port)
	}
	if user := os.Getenv("DB_USER"); user != "" {
		viper.Set("database.user", user)
	}
	if password := os.Getenv("DB_PASSWORD"); password != "" {
		viper.Set("database.password", password)
	}
	if dbname := os.Getenv("DB_NAME"); dbname != "" {
		viper.Set("database.dbname", dbname)
	}
	if sslmode := os.Getenv("DB_SSLMODE"); sslmode != "" {
		viper.Set("database.sslmode", sslmode)
	}

	if err := viper.Unmarshal(&cfg); err != nil {
		return nil, cfg, fmt.Errorf("unable to decode config: %v", err)
	}

	dsn := fmt.Sprintf("host=%s user=%s password=%s dbname=%s port=%d sslmode=%s TimeZone=Asia/Kolkata",
		cfg.Database.Host,
		cfg.Database.User,
		cfg.Database.Password,
		cfg.Database.DBName,
		cfg.Database.Port,
		cfg.Database.SSLMode,
	)

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		return nil, cfg, err
	}

	DB = db
	log.Println("Database connection established successfully.")

	// Auto-migrate tables (User and Achievement)
	err = DB.AutoMigrate(&User{}, &Achievement{})
	if err != nil {
		return nil, cfg, fmt.Errorf("database auto-migration failed: %v", err)
	}
	log.Println("Database migration completed successfully.")

	// Seed fake users
	seedFakeUsers()

	return DB, cfg, nil
}

func seedFakeUsers() {
	// Let's create a list of fake users to seed
	fakeUsers := []struct {
		Username string
		Password string
		Role     string
		Domain   string
	}{
		{"student1", "password", "student", ""},
		{"student2", "password", "student", ""},
		{"gns_admin", "password", "domain_admin", "GnS"},
		{"anc_admin", "password", "domain_admin", "AnC"},
		{"snt_admin", "password", "domain_admin", "SnT"},
		{"mnc_admin", "password", "domain_admin", "MnC"},
		{"master_admin", "password", "master_admin", ""},
	}

	for _, fu := range fakeUsers {
		var existing User
		err := DB.Where("username = ?", fu.Username).First(&existing).Error
		if err != nil {
			// User does not exist, let's create it
			hashedPassword, err := bcrypt.GenerateFromPassword([]byte(fu.Password), bcrypt.DefaultCost)
			if err != nil {
				log.Printf("Failed to hash password for seed user %s: %v", fu.Username, err)
				continue
			}

			user := User{
				Username:     fu.Username,
				PasswordHash: string(hashedPassword),
				Role:         fu.Role,
				Domain:       fu.Domain,
				CreatedAt:    time.Now(),
			}

			if err := DB.Create(&user).Error; err != nil {
				log.Printf("Failed to create seed user %s: %v", fu.Username, err)
			} else {
				log.Printf("Seeded user: %s (%s)", fu.Username, fu.Role)
			}
		}
	}
}
