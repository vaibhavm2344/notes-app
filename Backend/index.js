import express from "express";
import cors from "cors";
import { MongoClient, ObjectId } from 'mongodb';

const app = express();
const port = 3000;

const client = new MongoClient("mongodb://localhost:27017");
const dbName = 'notes';

app.use(cors());
app.use(express.json());

app.get("/api/notes", async (req, res) => {
  const db = client.db(dbName);
  const notes = await db.collection("note").find().toArray();
  res.json(notes);
});

app.post("/api/notes", async (req, res) => {
  const newNote = req.body;
  const db = client.db(dbName);
  const result = await db.collection("note").insertOne(newNote);
  res.json({ _id: result.insertedId, ...newNote });
});

app.delete("/api/notes/:id", async (req, res) => {
  const db = client.db(dbName);
  const id = new ObjectId(req.params.id);
  await db.collection("note").deleteOne({ _id: id });
  res.sendStatus(200);
});

await client.connect();
app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
});