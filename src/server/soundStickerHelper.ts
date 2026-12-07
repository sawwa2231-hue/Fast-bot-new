import { randomBytes } from "crypto";
import $protobuf from "protobufjs/minimal.js";
import {
  proto,
  prepareWAMessageMedia,
  normalizeMessageContent,
  getContentType,
  generateMessageIDV2,
  isPnUser,
  isLidUser,
  jidNormalizedUser,
} from "@kaels/casileys";

const Reader = $protobuf.Reader;

let protoPatched = false;

/**
 * Runtime-patches @kaels/casileys WAProto (v0.5.2) to encode & decode
 * native WhatsApp Sound Stickers:
 *  - proto.Message field 134: audioStickerMessage (FutureProofMessage)
 *  - proto.Message.StickerMessage field 26: audioMessage (AudioMessage)
 */
export function ensureSoundStickerProtoPatched(): void {
  if (protoPatched) return;
  protoPatched = true;

  const Msg: any = proto.Message;
  const StickerMsg: any = proto.Message.StickerMessage;
  const FutureProofMsg: any = proto.Message.FutureProofMessage;
  const AudioMsg: any = proto.Message.AudioMessage;

  if (!Msg || !StickerMsg || !FutureProofMsg || !AudioMsg) return;

  // 1. Patch StickerMessage (field 26 -> audioMessage, tag = (26 << 3) | 2 = 210)
  if (!StickerMsg.__soundStickerPatched) {
    StickerMsg.__soundStickerPatched = true;

    const origStickerEncode = StickerMsg.encode;
    const origStickerDecode = StickerMsg.decode;
    const origStickerFromObject = StickerMsg.fromObject;
    const origStickerToObject = StickerMsg.toObject;

    StickerMsg.encode = function encode(m: any, w?: any) {
      const writer = origStickerEncode.call(this, m, w);
      if (m && m.audioMessage != null && Object.prototype.hasOwnProperty.call(m, "audioMessage")) {
        AudioMsg.encode(m.audioMessage, writer.uint32(210).fork()).ldelim();
      }
      return writer;
    };

    StickerMsg.decode = function decode(r: any, l?: number, e?: number, n?: number) {
      const reader = r instanceof Reader ? r : Reader.create(r);
      const startPos = reader.pos;
      const m = origStickerDecode.call(this, reader, l, e, n);
      const endPos = reader.pos;
      if (endPos > startPos) {
        try {
          const scan = Reader.create(reader.buf);
          scan.pos = startPos;
          while (scan.pos < endPos) {
            const t = scan.uint32();
            if (e !== undefined && t === e) break;
            const field = t >>> 3;
            const wire = t & 7;
            if (field === 26 && wire === 2) {
              const len = scan.uint32();
              m.audioMessage = AudioMsg.decode(scan, len, undefined, (n || 0) + 1);
            } else {
              scan.skipType(wire);
            }
          }
        } catch {
          // Non-fatal scan guard for unknown/malformed trailing fields
        }
      }
      return m;
    };

    StickerMsg.fromObject = function fromObject(d: any, n?: number) {
      const m = origStickerFromObject.call(this, d, n);
      if (d && d.audioMessage != null && typeof d.audioMessage === "object") {
        m.audioMessage = AudioMsg.fromObject(d.audioMessage, (n || 0) + 1);
      }
      return m;
    };

    StickerMsg.toObject = function toObject(m: any, o?: any) {
      const d = origStickerToObject.call(this, m, o);
      if (m && m.audioMessage != null && Object.prototype.hasOwnProperty.call(m, "audioMessage")) {
        d.audioMessage = AudioMsg.toObject(m.audioMessage, o);
      }
      return d;
    };
  }

  // 2. Patch Message (field 134 -> audioStickerMessage, tag = (134 << 3) | 2 = 1074)
  if (!Msg.__soundStickerPatched) {
    Msg.__soundStickerPatched = true;

    const origMsgEncode = Msg.encode;
    const origMsgDecode = Msg.decode;
    const origMsgFromObject = Msg.fromObject;
    const origMsgToObject = Msg.toObject;

    Msg.encode = function encode(m: any, w?: any) {
      const writer = origMsgEncode.call(this, m, w);
      if (
        m &&
        m.audioStickerMessage != null &&
        Object.prototype.hasOwnProperty.call(m, "audioStickerMessage")
      ) {
        FutureProofMsg.encode(m.audioStickerMessage, writer.uint32(1074).fork()).ldelim();
      }
      return writer;
    };

    Msg.decode = function decode(r: any, l?: number, e?: number, n?: number) {
      const reader = r instanceof Reader ? r : Reader.create(r);
      const startPos = reader.pos;
      const m = origMsgDecode.call(this, reader, l, e, n);
      const endPos = reader.pos;
      if (endPos > startPos) {
        try {
          const scan = Reader.create(reader.buf);
          scan.pos = startPos;
          while (scan.pos < endPos) {
            const t = scan.uint32();
            if (e !== undefined && t === e) break;
            const field = t >>> 3;
            const wire = t & 7;
            if (field === 134 && wire === 2) {
              const len = scan.uint32();
              m.audioStickerMessage = FutureProofMsg.decode(scan, len, undefined, (n || 0) + 1);
            } else {
              scan.skipType(wire);
            }
          }
        } catch {
          // Non-fatal scan guard
        }
      }
      return m;
    };

    Msg.fromObject = function fromObject(d: any, n?: number) {
      const m = origMsgFromObject.call(this, d, n);
      if (d && d.audioStickerMessage != null && typeof d.audioStickerMessage === "object") {
        m.audioStickerMessage = FutureProofMsg.fromObject(d.audioStickerMessage, (n || 0) + 1);
      }
      return m;
    };

    Msg.toObject = function toObject(m: any, o?: any) {
      const d = origMsgToObject.call(this, m, o);
      if (
        m &&
        m.audioStickerMessage != null &&
        Object.prototype.hasOwnProperty.call(m, "audioStickerMessage")
      ) {
        d.audioStickerMessage = FutureProofMsg.toObject(m.audioStickerMessage, o);
      }
      return d;
    };
  }
}

export interface SendSoundStickerParams {
  webpBuffer: Buffer;
  audioBuffer: Buffer;
  durationSeconds?: number;
  emojis?: string[];
  quoted?: any;
  isAnimated?: boolean;
}

/**
 * Uploads both the animated WebP sticker and the Ogg/Opus audio track,
 * then relays a native WhatsApp Sound Sticker (Message field 134 + StickerMessage field 26).
 */
export async function sendSoundSticker(
  sock: any,
  jid: string,
  params: SendSoundStickerParams
): Promise<string> {
  if (!sock) throw new Error("WhatsApp socket is not connected");
  ensureSoundStickerProtoPatched();

  const {
    webpBuffer,
    audioBuffer,
    durationSeconds,
    emojis = ["🎵", "✨"],
    quoted,
    isAnimated = true,
  } = params;

  const upload = sock.waUploadToServer;
  if (typeof upload !== "function") {
    throw new Error("Socket media uploader is unavailable");
  }

  // Upload WebP sticker (/mms/image) & Ogg/Opus audio (/mms/audio) concurrently
  const [stickerMedia, audioMedia] = await Promise.all([
    prepareWAMessageMedia(
      { sticker: webpBuffer },
      { upload, logger: sock.logger, jid } as any
    ),
    prepareWAMessageMedia(
      {
        audio: audioBuffer,
        mimetype: "audio/ogg; codecs=opus",
        ptt: false,
        seconds: durationSeconds && durationSeconds > 0 ? Math.round(durationSeconds) : undefined,
      },
      { upload, logger: sock.logger, jid } as any
    ),
  ]);

  if (!stickerMedia?.stickerMessage) {
    throw new Error("Failed to prepare WebP sticker upload");
  }
  if (!audioMedia?.audioMessage) {
    throw new Error("Failed to prepare Ogg/Opus audio upload");
  }

  // Construct inner StickerMessage with embedded AudioMessage (field 26)
  const stickerMsg: any = proto.Message.StickerMessage.create({
    ...stickerMedia.stickerMessage,
    mimetype: "image/webp",
    width: 512,
    height: 512,
    isAnimated: Boolean(isAnimated),
    stickerSentTs: Date.now(),
    premium: 0,
    emojis: Array.isArray(emojis) ? emojis.join("") : "🎵",
  });
  stickerMsg.audioMessage = proto.Message.AudioMessage.create({
    ...audioMedia.audioMessage,
    mimetype: "audio/ogg; codecs=opus",
    ptt: false,
  });

  // Preserve quoted reply + ephemeral expiration context if replying to a message
  if (quoted?.key && quoted?.message) {
    const userJid = sock.authState?.creds?.me?.id;
    const participant = quoted.key.fromMe
      ? userJid
      : quoted.participant || quoted.key.participant || quoted.key.remoteJid;
    const rawQUnwrapped = normalizeMessageContent(quoted.message) || quoted.message;
    const qType = getContentType(rawQUnwrapped);
    let quotedMsgProto: any = rawQUnwrapped;
    if (qType && rawQUnwrapped[qType]) {
      quotedMsgProto = proto.Message.create({ [qType]: rawQUnwrapped[qType] });
      if (quotedMsgProto[qType] && typeof quotedMsgProto[qType] === "object" && "contextInfo" in quotedMsgProto[qType]) {
        delete quotedMsgProto[qType].contextInfo;
      }
    }
    const qCtxExpiration = qType ? rawQUnwrapped[qType]?.contextInfo?.expiration : undefined;
    stickerMsg.contextInfo = proto.ContextInfo.create({
      participant: participant ? jidNormalizedUser(participant) : undefined,
      stanzaId: quoted.key.id,
      quotedMessage: quotedMsgProto,
      ...(jid !== quoted.key.remoteJid ? { remoteJid: quoted.key.remoteJid } : {}),
      ...(qCtxExpiration ? { expiration: qCtxExpiration } : {}),
    });
  }

  const innerEnvelope: any = proto.Message.create({});
  innerEnvelope.stickerMessage = stickerMsg;

  const messageContextInfo: any = {
    messageSecret: randomBytes(32),
  };
  if (isPnUser(jid) || isLidUser(jid)) {
    messageContextInfo.deviceListMetadata = {
      recipientKeyHash: randomBytes(10),
      recipientTimestamp: Math.floor(Date.now() / 1000),
    };
    messageContextInfo.deviceListMetadataVersion = 2;
  }

  const outerMessage: any = proto.Message.create({
    messageContextInfo,
  });
  outerMessage.audioStickerMessage = proto.Message.FutureProofMessage.create({
    message: innerEnvelope,
  });

  // Prototype-only alias so @kaels/casileys normalizeMessageContent() unwraps audioStickerMessage
  // and sets <enc mediatype="sticker"> + type="media", while Object.hasOwnProperty("lottieStickerMessage")
  // remains false so field 74 is NEVER encoded onto the wire.
  const soundStickerProto = Object.create(proto.Message.prototype);
  Object.defineProperty(soundStickerProto, "lottieStickerMessage", {
    get() {
      return this.audioStickerMessage;
    },
    enumerable: false,
    configurable: true,
  });
  Object.setPrototypeOf(outerMessage, soundStickerProto);

  const userJid = sock.authState?.creds?.me?.id;
  const messageId = generateMessageIDV2(userJid);
  await sock.relayMessage(jid, outerMessage, { messageId });
  return messageId;
}
