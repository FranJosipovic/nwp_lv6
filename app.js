require("dotenv").config();
var express = require("express");
var path = require("path");
var cookieParser = require("cookie-parser");
var logger = require("morgan");
var mongoose = require("mongoose");
var expressLayouts = require("express-ejs-layouts");
var session = require("express-session");

var authRouter = require("./routes/auth");
var projectsRouter = require("./routes/projects");
var { isAuthenticated } = require("./middleware/auth");

var app = express();

// View engine setup
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");
app.use(expressLayouts);
app.set("layout", "layout");

// Connect to MongoDB
mongoose
  .connect(process.env.MONGO_CS)
  .then(() => console.log("Connected to MongoDB"))
  .catch((err) => console.error("MongoDB connection error:", err));

app.use(logger("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(
  session({
    secret: process.env.SESSION_SECRET || "your-secret-key",
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 },
  })
);
app.use(express.static(path.join(__dirname, "public")));

// Make user available in all views
app.use((req, res, next) => {
  res.locals.user = req.session.userId ? { name: req.session.userName } : null;
  next();
});

// Auth routes (public)
app.use("/", authRouter);

// Protected routes
app.use("/projects", isAuthenticated, projectsRouter);

// Redirect root to /projects if logged in
app.get("/", isAuthenticated, (req, res) => {
  res.redirect("/projects");
});

// Catch-all: redirect to /projects if logged in, otherwise to /signin
app.use((req, res) => {
  if (req.session.userId) {
    res.redirect("/projects");
  } else {
    res.redirect("/signin");
  }
});

module.exports = app;
