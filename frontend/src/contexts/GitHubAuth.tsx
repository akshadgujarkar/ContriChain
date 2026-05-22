// AuthContext.jsx

import {
    createContext,
    useContext,
    useEffect,
    useState,
} from "react";

import {
    GithubAuthProvider,
    GoogleAuthProvider,
    signInWithPopup,
    signOut,
    onAuthStateChanged,
    getAdditionalUserInfo,
    User,
} from "firebase/auth";

import { getAuth } from "firebase/auth";
import { app } from "./EtherContext";

type LoginCredentials =
    | {
          success: true;
          user: User;
          token: string | null;
          isNewUser?: boolean;
      }
    | {
          success: false;
          error?: unknown;
      };

const auth = getAuth(app);



const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // =========================
    // GITHUB LOGIN
    // =========================
    const loginWithGithub = async (): Promise<LoginCredentials> => {
        try {
            const provider = new GithubAuthProvider();

            // Optional scopes
            provider.addScope("read:user");
            provider.addScope("user:email");

            const result = await signInWithPopup(auth, provider);

            const credential =
                GithubAuthProvider.credentialFromResult(result);

            const token = credential.accessToken;

            const user = result.user;

            const additionalInfo =
                getAdditionalUserInfo(result);

            return {
                success: true,
                user,
                token,
                isNewUser: additionalInfo?.isNewUser,
            };
        } catch (error) {
            console.error("GitHub Login Error:", error);

            return {
                success: false,
            };
        }
    };

    // =========================
    // GOOGLE LOGIN (OPTIONAL)
    // =========================
    const loginWithGoogle = async () => {
        try {
            const provider = new GoogleAuthProvider();

            const result = await signInWithPopup(auth, provider);

            return {
                success: true,
                user: result.user,
            };
        } catch (error) {
            console.error("Google Login Error:", error);

            return {
                success: false,
                error,
            };
        }
    };

    // =========================
    // LOGOUT
    // =========================
    const logout = async () => {
        try {
            await signOut(auth);

            return {
                success: true,
            };
        } catch (error) {
            console.error("Logout Error:", error);

            return {
                success: false,
                error,
            };
        }
    };

    // =========================
    // AUTH STATE LISTENER
    // =========================
    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            setUser(currentUser);
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    // =========================
    // CONTEXT VALUE
    // =========================
    const value = {
        user,
        loading,
        loginWithGithub,
        loginWithGoogle,
        logout,
        isAuthenticated: !!user,
    };

    return (
        <AuthContext.Provider value={value}>
            {!loading && children}
        </AuthContext.Provider>
    );
};