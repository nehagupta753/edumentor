import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;

class StartupCheck {
  public static void main(String[] args) {
    if (Runtime.version().feature() < 21) {
      fail("EduMentor AI requires Java 21 or later.");
    }
    try (var listener = new ServerSocket()) {
      listener.bind(new InetSocketAddress(8080));
    } catch (IOException e) {
      fail("Port 8080 is unavailable. Free it or stop the existing application before retrying.");
    }

    var settings = new Properties();
    try (var input = Files.newInputStream(Path.of(".env"))) {
      settings.load(input);
    } catch (IOException | IllegalArgumentException e) {
      fail("Could not read .env as a Java properties file.");
    }

    String host = System.getenv().getOrDefault("DB_HOST", settings.getProperty("DB_HOST", "localhost"));
    String port = System.getenv().getOrDefault("DB_PORT", settings.getProperty("DB_PORT", "3306"));
    try (var connection = new Socket()) {
      connection.connect(new InetSocketAddress(host, Integer.parseInt(port)), 3000);
      connection.setSoTimeout(3000);
      // MySQL sends its handshake before the client supplies credentials.
      byte[] greeting = connection.getInputStream().readNBytes(5);
      if (greeting.length != 5 || greeting[3] != 0 || greeting[4] != 10) {
        throw new IOException("No MySQL protocol greeting");
      }
    } catch (IOException | IllegalArgumentException e) {
      fail("MySQL is unavailable at " + host + ":" + port + ". Start MySQL and check DB_HOST and DB_PORT.");
    }
    System.out.println("MySQL is reachable and port 8080 is available.");
  }

  private static void fail(String message) {
    System.err.println(message);
    System.exit(1);
  }
}
