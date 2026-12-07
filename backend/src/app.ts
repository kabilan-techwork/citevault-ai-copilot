import express from "express";
import {healthRouter} from "./routes/health";
import {authRouter} from "./routes/auth";
import {notFound, errorHandler} from "./middleware/error";

export const app = express();

app.use(express.json());
app.use('/api', healthRouter);
app.use('/api/auth', authRouter);
app.use(notFound);
app.use(errorHandler);
