import re
import uuid
import xml.etree.ElementTree as ET

def xml_patch(raw):
    xml=raw.decode('utf-8')
    eol='\r\n' if '\r\n' in xml else '\n'
    xml=xml.replace('\r\n','\n')
    assert 'RR17_AirDeflector_' not in xml
    # Both interior and exterior animations retain the same Delta door signal.
    # Only delay the original door request while the shield goes out.
    visibility="""        <Component ID="RR17_AftFairing" Node="RR17_SATCOM">
            <UseTemplate Name="ASOBO_GT_Visibility_Code">
                <VISIBILITY_CODE>(L:RR17_HIDE_SATCOM, bool) 0 ==</VISIBILITY_CODE>
            </UseTemplate>
        </Component>
"""
    insert=visibility
    part=''
    for side in 'LR':
        anim='RR17_AirDeflector_'+side
        guid=uuid.uuid5(uuid.NAMESPACE_URL,'rr17/C17/'+anim)
        pos=f'L:RR17_DEFLECTION_{side}, number'
        manual=f'L:RR17_AIR_DEFLECTOR_{side}, bool'
        door=f'L:C17_PARA_{side}, bool'
        # Use the same per-component O: variables for delta time and closing hold.
        # Closed hold (3.5s) includes margin over 100/30s native door travel.
        gate='('+door+') 1 =='
        assert xml.count(gate)==1
        xml=xml.replace(gate,gate+' ('+pos+') 100 &gt;= and')
        insert+=f"""        <Component ID="{anim}_Drive">
            <UseTemplate Name="ASOBO_GT_Update">
                <FREQUENCY>30</FREQUENCY>
                <UPDATE_CODE>
                    (E:SIMULATION TIME, seconds) (O:RR17_LastTime_{side}) - 0 max 0.20 min (&gt;O:RR17_DeltaTime_{side})
                    (E:SIMULATION TIME, seconds) (&gt;O:RR17_LastTime_{side})
                    (O:RR17_ClosingHold_{side}) (O:RR17_DeltaTime_{side}) - 0 max (&gt;O:RR17_ClosingHold_{side})
                    ({manual}) 1 == ({door}) 1 == or (O:RR17_ClosingHold_{side}) 0 &gt; or
                    if{{ ({pos}) (O:RR17_DeltaTime_{side}) 80 * + 100 min (&gt;{pos}) }}
                    els{{ ({pos}) (O:RR17_DeltaTime_{side}) 80 * - 0 max (&gt;{pos}) }}
                    ({door}) 1 == ({pos}) 100 &gt;= and
                    if{{ 3.50 (&gt;O:RR17_ClosingHold_{side}) }}
                </UPDATE_CODE>
            </UseTemplate>
        </Component>
"""
        part+=f"""  <Animation name="{anim}" guid="{guid}" type="Sim" typeparam="AutoPlay" />
  <PartInfo>
    <Name>{anim}</Name>
    <AnimLength>100</AnimLength>
    <Animation>
      <Parameter><Code>({pos}) 0 max 100 min</Code></Parameter>
    </Animation>
  </PartInfo>
"""
    pos=xml.index('<Component ID="ANIM">')
    xml=xml[:pos].rstrip()+'\n\n'+insert+'\n\t\t'+xml[pos:]
    xml=xml.replace('</ModelInfo>',part+'</ModelInfo>')
    ET.fromstring(xml)
    return xml.replace('\n',eol).encode('utf-8')
