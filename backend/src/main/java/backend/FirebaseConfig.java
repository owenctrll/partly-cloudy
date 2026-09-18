// All from chatgpt
//Conects Firebase to the backend
package backend;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import org.springframework.context.annotation.Configuration;

import jakarta.annotation.PostConstruct;
import java.io.IOException;

@Configuration
public class FirebaseConfig {
    // Runs on startup to initialize Firebase with default credentials
    @PostConstruct
    public void initializeFirebase() throws IOException {
        // Initlialize Firebase if not already initialized
        if (FirebaseApp.getApps().isEmpty()) {
            // Create FirebaseOptions using the default credentials
            FirebaseOptions options = FirebaseOptions.builder()
                    // Initialize with default credentials, which will use the service account key file specified in the GOOGLE_APPLICATION_CREDENTIALS environment variable
                    .setCredentials(GoogleCredentials.getApplicationDefault())
                    .build();
            // Initialize FirebaseApp with the specified options
            FirebaseApp.initializeApp(options);
        }
    }
}