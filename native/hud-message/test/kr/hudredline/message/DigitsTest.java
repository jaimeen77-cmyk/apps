package kr.hudredline.message;
import java.math.BigInteger; import java.util.*; import org.json.JSONObject; import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*;
import static org.junit.Assert.*;
/** (1.12) The digits' exchange, and which addresses are asked. The same numbers as in tests/cluster_redline/phone-pair.test.js. */
@RunWith(RobolectricTestRunner.class)
public class DigitsTest {
 @Test public void sameAsTheCar()throws Exception{Digits a=new Digits("048213",BigInteger.valueOf(123456)),b=new Digits("048213",BigInteger.valueOf(654320));String m=a.proof(b.mine());
  assertEquals(VECTOR,m+" "+a.key());
  // the car hashes a before b: turned round, or with other digits, it is not the same
  assertNotEquals(m,b.proof(a.mine()));assertNotEquals(m,new Digits("048214",BigInteger.valueOf(123456)).proof(b.mine()));}
 static final String VECTOR="M3FnslrrYMFIw8R04rHIghnjBI5iZ/ps9wMdaD4sFbQ= MrnO_L03OVzUrwfWDj1vXzHAg5Jsv49bISlpViYZc28";
 @Test public void numbersRefused()throws Exception{Digits a=new Digits("000000");byte[] z=new byte[256],one=new byte[256];one[255]=1;
  byte[] p=Arrays.copyOfRange(Digits.P.toByteArray(),1,257),less=p.clone();less[255]--;
  for(byte[] v:new byte[][]{z,one,p,less,new byte[5],Base64.getDecoder().decode(a.mine())})try{a.proof(Base64.getEncoder().encodeToString(v));fail();}catch(java.security.GeneralSecurityException e){/* so it should */}}
 @Test public void around()throws Exception{Map<String,android.net.Network> m=new LinkedHashMap<>();Pair.around(java.net.InetAddress.getByName("192.168.24.57"),24,null,m);assertEquals(253,m.size());assertTrue(m.containsKey("192.168.24.1")&&!m.containsKey("192.168.24.57")&&!m.containsKey("192.168.24.255"));
  m.clear();Pair.around(java.net.InetAddress.getByName("172.16.5.18"),28,null,m);assertEquals(13,m.size());assertTrue(m.containsKey("172.16.5.17")&&m.containsKey("172.16.5.30"));m.clear();Pair.around(java.net.InetAddress.getByName("10.1.2.3"),16,null,m);assertEquals(253,m.size());
  m.clear();Pair.around(java.net.InetAddress.getByName("8.8.8.8"),24,null,m);Pair.around(java.net.InetAddress.getByName("10.1.2.3"),8,null,m);Pair.around(java.net.InetAddress.getByName("fe80::1"),24,null,m);assertTrue(m.isEmpty());}
}
