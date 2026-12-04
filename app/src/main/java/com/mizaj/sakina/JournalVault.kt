package com.mizaj.sakina

import android.content.SharedPreferences
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal class JournalVault(private val storage: SharedPreferences) {
    private val alias = "com.mizaj.sakina.journal.aes.v1"

    private fun key(create: Boolean): SecretKey {
        val keyStore = KeyStore.getInstance("AndroidKeyStore").also { it.load(null) }
        val existing = keyStore.getKey(alias, null) as? SecretKey
        if (existing != null) return existing
        check(create) { "Journal encryption key is unavailable" }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setRandomizedEncryptionRequired(true)
            .build())
        return generator.generateKey()
    }

    @Synchronized fun read(): JSONObject {
        val encrypted = storage.getString("journalEncrypted", null)
            ?: return JSONObject().put("entries", JSONArray()).put("draft", "")
        val bytes = Base64.decode(encrypted, Base64.NO_WRAP)
        require(bytes.size > 12) { "Encrypted journal data is incomplete" }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, key(false), GCMParameterSpec(128, bytes, 0, 12))
        val clear = cipher.doFinal(bytes, 12, bytes.size - 12).toString(Charsets.UTF_8)
        val value = JSONObject(clear)
        if (!value.has("entries")) value.put("entries", JSONArray())
        if (!value.has("draft")) value.put("draft", "")
        if (!value.has("draftTitle")) value.put("draftTitle", "")
        return value
    }

    @Synchronized fun write(value: JSONObject) {
        val clean = JSONObject()
            .put("entries", value.optJSONArray("entries") ?: JSONArray())
            .put("draft", value.optString("draft", ""))
            .put("draftTitle", value.optString("draftTitle", ""))
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key(true))
        val encrypted = cipher.doFinal(clean.toString().toByteArray(Charsets.UTF_8))
        val bytes = cipher.iv + encrypted
        check(storage.edit().putString("journalEncrypted", Base64.encodeToString(bytes, Base64.NO_WRAP)).commit()) {
            "Could not persist encrypted journal"
        }
    }
}
