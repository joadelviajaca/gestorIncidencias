import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

// --- CONFIGURACIÓN ---
const app = express();
const PORT = 3001; // Usamos el 3001 para que no choque con el otro si lo tienen abierto
const SECRET_KEY = 'secret_incidencias_key';

app.use(cors());
app.use(express.json());

// --- BASE DE DATOS ---
let mongoServer;
const connectDB = async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  console.log("🏢 BBDD Incidencias Conectada.");
  await seedDatabase();
};

// --- MODELOS ---
const UserSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  name: { type: String, required: true },
  role: { type: String, default: 'user' } // 'admin' o 'user'
});

const IncidenceSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  priority: { type: String, enum: ['Baja', 'Media', 'Alta'], required: true },
  status: { type: String, enum: ['Pendiente', 'En Proceso', 'Resuelta'], default: 'Pendiente' },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Relación
  userName: { type: String }, // Guardamos el nombre para facilitar el front
  date: { type: Date, default: Date.now }
});

const User = mongoose.model('User', UserSchema);
const Incidence = mongoose.model('Incidence', IncidenceSchema);

// --- SEED (DATOS DE PRUEBA) ---
const seedDatabase = async () => {
  if ((await User.countDocuments()) === 0) {
    const hash = await bcrypt.hash('1234', 10);

    // Usuarios
    const u1 = await User.create({ name: 'Admin IT', email: 'admin@empresa.com', password: hash, role: 'admin' });
    const u2 = await User.create({ name: 'Pepe Empleado', email: 'pepe@empresa.com', password: hash, role: 'user' });

    // Incidencias Iniciales
    await Incidence.create([
      { title: 'No hay internet en planta 2', description: 'El router parpadea en rojo.', priority: 'Alta', userId: u2._id, userName: u2.name },
      { title: 'Silla rota', description: 'Se le ha salido una rueda a la silla de recepción.', priority: 'Baja', userId: u2._id, userName: u2.name },
      { title: 'Actualizar Licencias', description: 'Caducan las licencias de Office mañana.', priority: 'Alta', userId: u1._id, userName: u1.name }
    ]);
    console.log("🌱 Datos sembrados. Users: admin@empresa.com / pepe@empresa.com (Pass: 1234)");
  }
};

// --- MIDDLEWARES ---

// Latencia artificial (Simular red lenta)
app.use((req, res, next) => {
  setTimeout(next, 500); // 500ms de retraso fijo
});

// Autenticación JWT
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Token requerido' });

  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) return res.status(401).json({ message: 'Token inválido o expirado' }); // Ojo: 401 para provocar logout
    req.user = user;
    next();
  });
};

// --- RUTAS PÚBLICAS ---

app.post('/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(400).json({ message: 'Credenciales inválidas' });
  }

  const token = jwt.sign({ id: user._id, name: user.name, email: user.email }, SECRET_KEY, { expiresIn: '2h' });
  res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
});

app.post('/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  if(await User.findOne({ email })) return res.status(400).json({ message: 'Email ya registrado' });
  
  const hash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, password: hash });
  
  const token = jwt.sign({ id: user._id, name: user.name, email: user.email }, SECRET_KEY, { expiresIn: '2h' });
  res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
});

// --- RUTAS PROTEGIDAS (Requieren Token) ---

// GET /incidences - Obtener todas
app.get('/incidences', authenticateToken, async (req, res) => {
  const incidences = await Incidence.find().sort({ date: -1 }); // Las más nuevas primero
  res.json(incidences);
});

// GET /incidences/:id - Obtener una
app.get('/incidences/:id', authenticateToken, async (req, res) => {
  try {
      const incidence = await Incidence.findById(req.params.id);
      if(!incidence) return res.status(404).json({message: 'No encontrada'});
      res.json(incidence);
  } catch (e) { res.status(500).json({message: 'Error servidor'}); }
});

// POST /incidences - Crear nueva
app.post('/incidences', authenticateToken, async (req, res) => {
  try {
    const { title, description, priority } = req.body;
    
    // Validaciones básicas de backend
    if (!title || !description || !priority) {
      return res.status(400).json({ message: 'Faltan datos obligatorios' });
    }

    const newIncidence = await Incidence.create({
      title,
      description,
      priority,
      userId: req.user.id,     // Cogemos el ID del token (seguridad)
      userName: req.user.name  // Cogemos el nombre del token
    });
    
    res.status(201).json(newIncidence);
  } catch (error) {
    res.status(500).json({ message: 'Error al guardar incidencia' });
  }
});

// DELETE /incidences/:id - Borrar
app.delete('/incidences/:id', authenticateToken, async (req, res) => {
  await Incidence.findByIdAndDelete(req.params.id);
  res.json({ message: 'Incidencia eliminada' });
});

// --- ARRANCAR ---
connectDB().then(() => {
  app.listen(PORT, () => console.log(`📋 API Incidencias corriendo en http://localhost:${PORT}`));
});