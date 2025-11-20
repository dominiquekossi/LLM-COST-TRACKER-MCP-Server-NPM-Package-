import express, { Express, Request, Response, NextFunction } from "express";
import { Server } from "http";
import { CostTracker } from "../CostTracker";
import { BudgetManager } from "../BudgetManager";

/**
 * Configuration for the MCP Server
 */
export interface ServerConfig {
  /** Port to listen on */
  port: number;
  /** Host to bind to */
  host: string;
  /** Cost tracker instance */
  costTracker: CostTracker;
  /** Budget manager instance */
  budgetManager: BudgetManager;
}

/**
 * MCP Server that exposes REST API endpoints for cost tracking and budget management
 */
export class MCPServer {
  private app: Express;
  private server?: Server;
  private config: ServerConfig;

  /**
   * Creates a new MCPServer instance
   * @param config - Server configuration
   */
  constructor(config: ServerConfig) {
    this.config = config;
    this.app = express();

    // Set up JSON body parser middleware
    this.app.use(express.json());

    // Set up routes
    this.setupRoutes();

    // Set up error handling middleware
    this.app.use(
      (err: Error, req: Request, res: Response, next: NextFunction) => {
        console.error("Server error:", err);
        res.status(500).json({
          error: "Internal Server Error",
          details: err.message,
        });
      }
    );
  }

  /**
   * Set up all API routes
   */
  private setupRoutes(): void {
    // POST /cost.track - Track a new LLM API call
    this.app.post("/cost.track", async (req: Request, res: Response) => {
      try {
        const { provider, model, inputTokens, outputTokens, namespace } =
          req.body;

        // Validate request body
        if (!provider || typeof provider !== "string") {
          return res.status(400).json({
            error: "Bad Request",
            details: "provider is required and must be a string",
          });
        }

        if (!model || typeof model !== "string") {
          return res.status(400).json({
            error: "Bad Request",
            details: "model is required and must be a string",
          });
        }

        if (
          typeof inputTokens !== "number" ||
          inputTokens < 0 ||
          !Number.isInteger(inputTokens)
        ) {
          return res.status(400).json({
            error: "Bad Request",
            details: "inputTokens must be a non-negative integer",
          });
        }

        if (
          typeof outputTokens !== "number" ||
          outputTokens < 0 ||
          !Number.isInteger(outputTokens)
        ) {
          return res.status(400).json({
            error: "Bad Request",
            details: "outputTokens must be a non-negative integer",
          });
        }

        // Call costTracker.track()
        const costEvent = await this.config.costTracker.track({
          provider,
          model,
          inputTokens,
          outputTokens,
          namespace,
        });

        // Return CostEvent with HTTP 200
        res.status(200).json(costEvent);
      } catch (error: any) {
        // Handle errors with appropriate status codes
        if (error.name === "ValidationError") {
          res.status(400).json({
            error: "Validation Error",
            details: error.message,
          });
        } else {
          res.status(500).json({
            error: "Internal Server Error",
            details: error.message,
          });
        }
      }
    });

    // GET /cost.summary - Get summary of all tracked costs
    this.app.get("/cost.summary", async (req: Request, res: Response) => {
      try {
        // Extract namespace from query parameters
        const namespace = req.query.namespace as string | undefined;

        // Call costTracker.getSummary()
        const summary = await this.config.costTracker.getSummary(namespace);

        // Return CostSummary with HTTP 200
        res.status(200).json(summary);
      } catch (error: any) {
        res.status(500).json({
          error: "Internal Server Error",
          details: error.message,
        });
      }
    });

    // POST /cost.reset - Clear all cost history
    this.app.post("/cost.reset", async (req: Request, res: Response) => {
      try {
        // Extract namespace from request body
        const { namespace } = req.body;

        // Call costTracker.reset()
        await this.config.costTracker.reset(namespace);

        // Return success response
        res.status(200).json({ success: true });
      } catch (error: any) {
        res.status(500).json({
          error: "Internal Server Error",
          details: error.message,
        });
      }
    });

    // POST /budget.set - Set or update budget configuration
    this.app.post("/budget.set", async (req: Request, res: Response) => {
      try {
        const { limitUSD, thresholdPercent, resetInterval, namespace } =
          req.body;

        // Validate request body
        if (typeof limitUSD !== "number" || limitUSD <= 0) {
          return res.status(400).json({
            error: "Bad Request",
            details: "limitUSD must be a positive number",
          });
        }

        if (
          thresholdPercent !== undefined &&
          (typeof thresholdPercent !== "number" ||
            thresholdPercent < 0 ||
            thresholdPercent > 100)
        ) {
          return res.status(400).json({
            error: "Bad Request",
            details: "thresholdPercent must be a number between 0 and 100",
          });
        }

        // Call budgetManager.updateConfig()
        this.config.budgetManager.updateConfig({
          limitUSD,
          thresholdPercent,
          resetInterval,
          namespace,
        });

        // Return success response
        res.status(200).json({ success: true });
      } catch (error: any) {
        res.status(500).json({
          error: "Internal Server Error",
          details: error.message,
        });
      }
    });

    // GET /budget.status - Get current budget status
    this.app.get("/budget.status", async (req: Request, res: Response) => {
      try {
        // Extract namespace from query parameters
        const namespace = req.query.namespace as string | undefined;

        // Note: Current BudgetManager doesn't support namespace in getStatus()
        // This would need to be enhanced for full namespace support
        // For now, we call getStatus() without namespace parameter

        // Call budgetManager.getStatus()
        const status = await this.config.budgetManager.getStatus();

        // Return BudgetStatus with HTTP 200
        res.status(200).json(status);
      } catch (error: any) {
        res.status(500).json({
          error: "Internal Server Error",
          details: error.message,
        });
      }
    });
  }

  /**
   * Start the HTTP server
   * @returns Promise that resolves when server is listening
   */
  async start(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.server = this.app.listen(
          this.config.port,
          this.config.host,
          () => {
            console.log(
              `MCP Server listening on http://${this.config.host}:${this.config.port}`
            );
            resolve();
          }
        );

        // Handle port conflicts and other errors
        this.server.on("error", (error: NodeJS.ErrnoException) => {
          if (error.code === "EADDRINUSE") {
            reject(
              new Error(
                `Port ${this.config.port} is already in use. Please choose a different port.`
              )
            );
          } else {
            reject(error);
          }
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Stop the HTTP server gracefully
   * @returns Promise that resolves when server is closed
   */
  async stop(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.server) {
        resolve();
        return;
      }

      this.server.close((err) => {
        if (err) {
          reject(err);
        } else {
          console.log("MCP Server stopped");
          resolve();
        }
      });
    });
  }
}
