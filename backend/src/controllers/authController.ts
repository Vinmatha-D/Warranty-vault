import { Request, Response } from 'express';
import { UserModel } from '../models/User';
import {
  generateToken,
  hashPassword,
  comparePassword,
  JwtPayload,
} from '../middleware/authMiddleware';

export class AuthController {
  /**
   * POST /api/auth/signup
   * Register a new user account with hashed password.
   */
  public static async signup(req: Request, res: Response) {
    try {
      const { email, password, name, role, organization, walletAddress } = req.body;

      // Check if user already exists
      const existingUser = await UserModel.findOne({
        $or: [
          { email: email.toLowerCase() },
          ...(walletAddress ? [{ walletAddress: walletAddress.toLowerCase() }] : []),
        ],
      });

      if (existingUser) {
        return res.status(409).json({
          success: false,
          error: 'An account with this email or wallet address already exists.',
        });
      }

      // Hash password before storing
      const passwordHash = await hashPassword(password);

      // Create the user
      const user = await UserModel.create({
        email: email.toLowerCase(),
        passwordHash,
        name,
        role: role || 'customer',
        organization,
        walletAddress: walletAddress ? walletAddress.toLowerCase() : undefined,
        isVerified: false,
      });

      // Generate JWT token
      const tokenPayload: JwtPayload = {
        userId: user._id.toString(),
        email: user.email!,
        role: user.role as JwtPayload['role'],
        walletAddress: user.walletAddress,
      };

      const token = generateToken(tokenPayload);

      res.status(201).json({
        success: true,
        message: 'Account created successfully.',
        token,
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          role: user.role,
          organization: user.organization,
        },
      });
    } catch (err: any) {
      console.error('Signup error:', err.message);
      res.status(500).json({
        success: false,
        error: 'Account creation failed. Please try again later.',
      });
    }
  }

  /**
   * POST /api/auth/login
   * Authenticate user credentials and return a JWT token.
   */
  public static async login(req: Request, res: Response) {
    try {
      const { email, password } = req.body;

      // Find user by email (select passwordHash explicitly since it's normally excluded)
      const user = await UserModel.findOne({ email: email.toLowerCase() }).select('+passwordHash');

      if (!user || !user.passwordHash) {
        return res.status(401).json({
          success: false,
          error: 'Invalid email or password.',
        });
      }

      // Verify password
      const isPasswordValid = await comparePassword(password, user.passwordHash);
      if (!isPasswordValid) {
        return res.status(401).json({
          success: false,
          error: 'Invalid email or password.',
        });
      }

      // Generate JWT token
      const tokenPayload: JwtPayload = {
        userId: user._id.toString(),
        email: user.email!,
        role: user.role as JwtPayload['role'],
        walletAddress: user.walletAddress,
      };

      const token = generateToken(tokenPayload);

      res.json({
        success: true,
        message: 'Login successful.',
        token,
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          role: user.role,
          organization: user.organization,
        },
      });
    } catch (err: any) {
      console.error('Login error:', err.message);
      res.status(500).json({
        success: false,
        error: 'Login failed. Please try again later.',
      });
    }
  }

  /**
   * GET /api/auth/me
   * Return the currently authenticated user's profile.
   */
  public static async getProfile(req: any, res: Response) {
    try {
      const user = await UserModel.findById(req.actor.userId);

      if (!user) {
        return res.status(404).json({
          success: false,
          error: 'User not found.',
        });
      }

      res.json({
        success: true,
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          role: user.role,
          organization: user.organization,
          walletAddress: user.walletAddress,
          isVerified: user.isVerified,
        },
      });
    } catch (err: any) {
      console.error('Profile fetch error:', err.message);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch profile.',
      });
    }
  }
}
