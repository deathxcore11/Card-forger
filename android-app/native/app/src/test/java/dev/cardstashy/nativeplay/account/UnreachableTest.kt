package dev.cardstashy.nativeplay.account

import org.junit.Assert.assertTrue
import org.junit.Test

/** Randall's Fold, 1 Dec: "Couldn't reach the account service" on Wi-Fi. The sentence now names which failure it was. */
class UnreachableTest {
    @Test fun namesEachFailure() {
        assertTrue(Account.unreachable(java.net.UnknownHostException("x")).contains("address could not be found"))
        assertTrue(Account.unreachable(java.net.SocketTimeoutException()).contains("took too long"))
        assertTrue(Account.unreachable(javax.net.ssl.SSLHandshakeException("x")).contains("secure connection failed"))
        assertTrue(Account.unreachable(java.net.ConnectException()).contains("refused"))
        assertTrue(Account.unreachable(java.io.IOException()).contains("dropped"))
        assertTrue(Account.unreachable(IllegalStateException()).contains("could not be read (IllegalStateException)"))
        assertTrue(Account.unreachable(java.io.IOException()).startsWith("Couldn’t reach the account service"))
    }
}
